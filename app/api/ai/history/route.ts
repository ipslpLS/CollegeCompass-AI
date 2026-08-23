import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/http";
import { requireUser } from "@/lib/supabase/server";

const historyQuerySchema = z.object({
  collectionId: z.string().uuid(),
  scopeId: z.string().uuid().optional(),
});

type StoredResult = {
  result_json: {
    answer?: unknown;
    citationIds?: unknown;
    inferences?: unknown;
  };
  created_at: string;
};

type StoredRun = {
  id: string;
  user_prompt: string | null;
  completed_at: string | null;
  created_at: string;
  ai_results: StoredResult[] | null;
};

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const input = historyQuerySchema.parse({
      collectionId: url.searchParams.get("collectionId"),
      scopeId: url.searchParams.get("scopeId") || undefined,
    });
    const { supabase, user } = await requireUser();
    let query = supabase
      .from("ai_action_runs")
      .select("id,user_prompt,completed_at,created_at,ai_results(result_json,created_at)")
      .eq("user_id", user.id)
      .eq("action_type", "question")
      .eq("college_collection_id", input.collectionId)
      .order("created_at", { ascending: true })
      .limit(100);
    query = input.scopeId ? query.eq("student_data_scope_id", input.scopeId) : query.is("student_data_scope_id", null);
    const { data, error } = await query;
    if (error) throw error;

    const turns = ((data ?? []) as StoredRun[]).flatMap((run) => {
      const result = run.ai_results?.[0];
      if (!result || typeof result.result_json.answer !== "string") return [];
      return [{
        id: run.id,
        prompt: run.user_prompt ?? "",
        answer: result.result_json.answer,
        citationIds: Array.isArray(result.result_json.citationIds) ? result.result_json.citationIds.filter((id): id is string => typeof id === "string") : [],
        inferences: Array.isArray(result.result_json.inferences) ? result.result_json.inferences.filter((item): item is string => typeof item === "string") : [],
        createdAt: run.completed_at ?? result.created_at ?? run.created_at,
      }];
    });
    return NextResponse.json({ turns });
  } catch (error) {
    return apiError(error);
  }
}
