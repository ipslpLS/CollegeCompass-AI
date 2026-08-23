import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/http";
import { DEFAULT_SCOPE_SECTIONS } from "@/lib/profile-scopes";
import { determineRequirementStatus, deadlineRisk } from "@/lib/requirements";
import { requireUser } from "@/lib/supabase/server";

const overrideSchema = z.object({ requirementId: z.string().uuid(), status: z.enum(["met", "missing", "unclear", "not_applicable", "needs_confirmation"]), note: z.string().trim().max(500).optional() });

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const collectionId = searchParams.get("collectionId");
    const scopeId = searchParams.get("scopeId");
    if (!collectionId) throw new Error("Choose a College Collection first.");
    if (scopeId && !z.string().uuid().safeParse(scopeId).success) throw new Error("Choose a valid student data scope.");
    const { supabase, user } = await requireUser();
    const [{ data: profile, error: profileError }, { data: scope, error: scopeError }, { data: items, error: itemsError }, { data: overrides, error: overridesError }] = await Promise.all([
      supabase.from("student_profiles").select("citizenships,curriculum,intended_degree_level,profile_data").eq("user_id", user.id).maybeSingle(),
      scopeId ? supabase.from("student_data_scopes").select("included_sections").eq("id", scopeId).maybeSingle() : Promise.resolve({ data: null, error: null }),
      supabase.from("college_collection_items").select("college_id,colleges(name)").eq("collection_id", collectionId),
      supabase.from("requirement_status_overrides").select("requirement_id,status,note").eq("user_id", user.id),
    ]);
    if (profileError || scopeError || itemsError || overridesError) throw profileError ?? scopeError ?? itemsError ?? overridesError;
    if (scopeId && !scope) throw new Error("The selected student data scope is unavailable.");
    const included = new Set((scope?.included_sections as string[] | undefined) ?? DEFAULT_SCOPE_SECTIONS);
    const profileData = (profile?.profile_data as Record<string, unknown> | undefined) ?? {};
    const scopedProfile = profile ? {
      citizenships: included.has("identity") ? profile.citizenships : [],
      curriculum: included.has("academics") ? profile.curriculum : null,
      intended_degree_level: included.has("preferences") ? profile.intended_degree_level : undefined,
      profile_data: { tests: included.has("tests") ? profileData.tests : undefined },
    } : {};
    const collegeIds = (items ?? []).map((item) => item.college_id);
    const [{ data: requirements, error: requirementsError }, { data: deadlines, error: deadlinesError }] = await Promise.all([
      collegeIds.length ? supabase.from("requirements").select("id,college_id,title,description,requirement_type,applies_to,is_required,source_id,college_sources(title,url,retrieved_at)").in("college_id", collegeIds).is("superseded_by", null) : Promise.resolve({ data: [], error: null }),
      collegeIds.length ? supabase.from("deadlines").select("id,college_id,deadline_type,application_round,due_date,source_id").in("college_id", collegeIds).is("superseded_by", null) : Promise.resolve({ data: [], error: null }),
    ]);
    if (requirementsError || deadlinesError) throw requirementsError ?? deadlinesError;
    const names = new Map((items ?? []).map((item) => [item.college_id, (item.colleges as unknown as { name: string } | null)?.name ?? "College"]));
    const overrideByRequirement = new Map((overrides ?? []).map((item) => [item.requirement_id, item]));
    return NextResponse.json({
      requirements: (requirements ?? []).map((item) => {
        const override = overrideByRequirement.get(item.id);
        return { ...item, collegeName: names.get(item.college_id), status: override?.status ?? determineRequirementStatus(item, scopedProfile), overrideNote: override?.note ?? null };
      }),
      deadlines: (deadlines ?? []).map((item) => ({ ...item, collegeName: names.get(item.college_id), risk: deadlineRisk(item.due_date) })),
    });
  } catch (error) { return apiError(error); }
}

export async function PUT(request: Request) {
  try {
    const input = overrideSchema.parse(await request.json());
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase.from("requirement_status_overrides").upsert({ user_id: user.id, requirement_id: input.requirementId, status: input.status, note: input.note ?? null, updated_at: new Date().toISOString() }, { onConflict: "user_id,requirement_id" }).select().single();
    if (error) throw error;
    return NextResponse.json({ override: data });
  } catch (error) { return apiError(error); }
}
