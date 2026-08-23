import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { requireUser } from "@/lib/supabase/server";

export async function GET() {
  try {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.from("college_sources").select("id,college_id,title,url,source_type,retrieved_at,metadata,colleges(name)").order("retrieved_at", { ascending: false }).limit(100);
    if (error) throw error;
    const now = Date.now();
    return NextResponse.json({ sources: (data ?? []).map((source) => ({ ...source, freshness: now - new Date(source.retrieved_at).getTime() > 1000 * 60 * 60 * 24 * 90 ? "stale" : "fresh" })) });
  } catch (error) { return apiError(error); }
}
