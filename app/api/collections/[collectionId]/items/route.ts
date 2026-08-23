import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { collectionItemsSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase/server";

export async function POST(request: Request, { params }: { params: Promise<{ collectionId: string }> }) {
  try {
    const { collectionId } = await params;
    const { collegeIds } = collectionItemsSchema.parse(await request.json());
    const { supabase } = await requireUser();
    const { data: collection, error: collectionError } = await supabase.from("college_collections").select("id").eq("id", collectionId).single();
    if (collectionError || !collection) throw new Error("The collection is unavailable.");
    const { error } = await supabase.from("college_collection_items").upsert(collegeIds.map((collegeId, position) => ({ collection_id: collectionId, college_id: collegeId, position, added_by: "user" })), { onConflict: "collection_id,college_id" });
    if (error) throw error;
    return NextResponse.json({ added: collegeIds.length });
  } catch (error) { return apiError(error); }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ collectionId: string }> }) {
  try {
    const { collectionId } = await params;
    const collegeId = new URL(request.url).searchParams.get("collegeId");
    if (!collegeId) throw new Error("Choose a college to remove.");
    const { supabase } = await requireUser();
    const { error } = await supabase.from("college_collection_items").delete().eq("collection_id", collectionId).eq("college_id", collegeId);
    if (error) throw error;
    return NextResponse.json({ removed: collegeId });
  } catch (error) { return apiError(error); }
}
