import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { DEFAULT_SCOPE_SECTIONS } from "@/lib/profile-scopes";
import { generateValidatedJson } from "@/lib/ai";
import { aiActionSchema, discoverOutputSchema, fitOutputSchema, iterateOutputSchema, questionOutputSchema, requirementsOutputSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase/server";

function retainKnownCitations(value: unknown, sourceIds: ReadonlySet<string>): unknown {
  if (Array.isArray(value)) return value.map((item) => retainKnownCitations(item, sourceIds));
  if (!value || typeof value !== "object") return value;

  return Object.fromEntries(Object.entries(value).map(([key, item]) => {
    if (key === "citationIds" && Array.isArray(item)) {
      return [key, [...new Set(item.filter((id): id is string => typeof id === "string" && sourceIds.has(id)))]];
    }
    return [key, retainKnownCitations(item, sourceIds)];
  }));
}

function citationIdsForAction(action: "discover" | "requirements" | "fit" | "iterate" | "question", data: unknown) {
  const result = data as { citationIds?: string[]; dimensions?: Array<{ citationIds?: string[] }>; items?: Array<{ citationIds?: string[] }> };
  if (action === "fit") return result.dimensions?.flatMap((item) => item.citationIds ?? []) ?? [];
  if (action === "requirements") return result.items?.flatMap((item) => item.citationIds ?? []) ?? [];
  return action === "question" ? result.citationIds ?? [] : [];
}

function scopedProfile(profile: Record<string, unknown> | null, scope: Record<string, unknown> | null) {
  if (!profile) return {};
  const included = (scope?.included_sections as string[] | undefined) ?? DEFAULT_SCOPE_SECTIONS;
  const data = (profile.profile_data as Record<string, unknown> | undefined) ?? {};
  return {
    identity: included.includes("identity") ? { country_of_residence: profile.country_of_residence, citizenships: profile.citizenships, graduation_year: profile.graduation_year } : undefined,
    academics: included.includes("academics") ? { curriculum: profile.curriculum, academics: data.academics } : undefined,
    tests: included.includes("tests") ? data.tests : undefined,
    activities: included.includes("activities") ? data.activities : undefined,
    awards: included.includes("awards") ? data.awards : undefined,
    preferences: included.includes("preferences") ? { intended_degree_level: profile.intended_degree_level, intended_majors: profile.intended_majors, preferred_countries: profile.preferred_countries, preferences: data.preferences } : undefined,
    financial: included.includes("financial") ? data.financial : undefined,
    essays: included.includes("essays") ? data.essays : undefined,
  };
}

export async function POST(request: Request) {
  let runId: string | undefined;
  try {
    const input = aiActionSchema.parse(await request.json());
    const { supabase, user } = await requireUser();
    const [{ data: profile, error: profileError }, { data: scope, error: scopeError }] = await Promise.all([
      supabase.from("student_profiles").select("*").eq("user_id", user.id).maybeSingle(),
      input.scopeId ? supabase.from("student_data_scopes").select("*").eq("id", input.scopeId).single() : Promise.resolve({ data: null, error: null }),
    ]);
    if (profileError || scopeError) throw profileError ?? scopeError;
    if (input.collectionId) {
      const { data, error } = await supabase.from("college_collections").select("id").eq("id", input.collectionId).single();
      if (error || !data) throw new Error("The selected collection is unavailable.");
    }
    const snapshotData = scopedProfile(profile as Record<string, unknown> | null, scope as Record<string, unknown> | null);
    let snapshotId: string | null = null;
    if (profile) {
      const { data, error } = await supabase.from("student_profile_snapshots").insert({ student_profile_id: profile.id, snapshot_data: snapshotData, reason: `${input.action} action` }).select("id").single();
      if (error) throw error;
      snapshotId = data.id;
    }
    const { data: run, error: runError } = await supabase.from("ai_action_runs").insert({
      user_id: user.id,
      action_type: input.action,
      college_collection_id: input.collectionId ?? null,
      student_profile_snapshot_id: snapshotId,
      student_data_scope_id: input.scopeId ?? null,
      user_prompt: input.prompt,
      input_summary: { has_collection: Boolean(input.collectionId), scope: scope?.name ?? "default" },
      model: null,
      status: "running",
      started_at: new Date().toISOString(),
    }).select("id").single();
    if (runError) throw runError;
    runId = run.id;

    const collegeIds = input.collectionId
      ? (await supabase.from("college_collection_items").select("college_id").eq("collection_id", input.collectionId)).data?.map((item) => item.college_id) ?? []
      : [];
    const [{ data: colleges }, { data: requirements }, { data: deadlines }, { data: sources }] = await Promise.all([
      collegeIds.length ? supabase.from("colleges").select("id,name,country,city").in("id", collegeIds) : supabase.from("colleges").select("id,name,country,city").limit(30),
      collegeIds.length ? supabase.from("requirements").select("id,college_id,title,description,requirement_type,applies_to,is_required,source_id").in("college_id", collegeIds).is("superseded_by", null).limit(120) : Promise.resolve({ data: [] }),
      collegeIds.length ? supabase.from("deadlines").select("id,college_id,deadline_type,application_round,due_date,source_id").in("college_id", collegeIds).is("superseded_by", null).limit(60) : Promise.resolve({ data: [] }),
      collegeIds.length ? supabase.from("college_sources").select("id,title,url,retrieved_at,source_type").in("college_id", collegeIds).limit(60) : Promise.resolve({ data: [] }),
    ]);
    const context = JSON.stringify({ student_profile: snapshotData, colleges, requirements, deadlines, sources });
    const settings = {
      discover: { schema: discoverOutputSchema, system: "Rank only the supplied colleges. Recommendations are planning guidance, not admission predictions. Keep deterministic filters visible in the rationale." },
      requirements: { schema: requirementsOutputSchema, system: "Assess supplied sourced requirements against the scoped profile. Do not decide ambiguous policy exceptions; mark them unclear or needs_confirmation. Citation IDs must be supplied source IDs." },
      fit: { schema: fitOutputSchema, system: "Give qualitative planning guidance only. Clearly separate admission competitiveness from personal fit. Do not predict outcomes. Citation IDs must be supplied source IDs." },
      iterate: { schema: iterateOutputSchema, system: "Suggest reversible, user-confirmed improvements only. Never claim an unsupported policy. Prefer copying a collection before major changes and never remove a college without the user's explicit confirmation." },
      question: { schema: questionOutputSchema, system: "Answer only from the supplied sourced context. Clearly label inferences and use supplied source IDs for citations." },
    } as const;
    const setting = settings[input.action];
    const generated = await generateValidatedJson({ action: input.action, schema: setting.schema, system: setting.system, prompt: `Student request: ${input.prompt}\n\nAllowed context:\n${context}` });
    const sourceIds = new Set((sources ?? []).map((source) => source.id));
    // A model can still copy a college or requirement UUID into citationIds.
    // Only persisted source IDs are valid for the citation foreign key and for
    // a source-grounded result shown to the student.
    const resultData = retainKnownCitations(generated.data, sourceIds);
    const resultType = input.action;
    const { data: result, error: resultError } = await supabase.from("ai_results").insert({ ai_action_run_id: run.id, result_type: resultType, title: `${input.action} result`, summary: "AI-assisted result", result_json: resultData, confidence: 0.7 }).select("id").single();
    if (resultError) throw resultError;
    const citationIds = citationIdsForAction(input.action, resultData);
    if (citationIds.length) {
      const { error } = await supabase.from("ai_result_citations").insert([...new Set(citationIds)].map((sourceId) => ({ ai_result_id: result.id, source_id: sourceId, relevance: "Referenced by the AI result" })));
      if (error) throw error;
    }
    await supabase.from("ai_action_runs").update({ status: "completed", model: generated.model, completed_at: new Date().toISOString() }).eq("id", run.id);
    return NextResponse.json({ runId: run.id, result: resultData });
  } catch (error) {
    if (runId) {
      try {
        const { supabase } = await requireUser();
        await supabase.from("ai_action_runs").update({ status: "failed", completed_at: new Date().toISOString() }).eq("id", runId);
      } catch { /* Preserve the original error. */ }
    }
    return apiError(error);
  }
}
