import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { researchSearchSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase/server";
import { searchTavily } from "@/lib/tavily";

export const runtime = "nodejs";

function isOfficialUrl(rawUrl: string, officialHost: string) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return host === officialHost || host.endsWith(`.${officialHost}`);
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  try {
    const input = researchSearchSchema.parse(await request.json());
    const { supabase } = await requireUser();
    const { data: membership, error: membershipError } = await supabase.from("college_collection_items").select("college_id").eq("collection_id", input.collectionId).eq("college_id", input.collegeId).maybeSingle();
    if (membershipError || !membership) throw new Error("Choose a college from one of your collections before searching for sources.");
    const { data: college, error: collegeError } = await supabase.from("colleges").select("name,website_url").eq("id", input.collegeId).single();
    if (collegeError || !college?.website_url) throw new Error("This college does not have a verified website domain in the catalog.");
    const officialHost = new URL(college.website_url).hostname.toLowerCase();
    const query = input.query || `${college.name} undergraduate admissions requirements deadlines English proficiency`;
    const results = await searchTavily(query, { includeDomains: [officialHost], maxResults: 5 });
    return NextResponse.json({
      query,
      results: results.filter((result) => isOfficialUrl(result.url, officialHost)),
    });
  } catch (error) {
    return apiError(error);
  }
}
