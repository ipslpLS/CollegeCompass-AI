import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/http";
import { requireUser } from "@/lib/supabase/server";

const copySchema = z.object({ name: z.string().trim().min(2).max(80) });

export async function POST(request: Request, { params }: { params: Promise<{ collectionId: string }> }) {
  try {
    const { collectionId } = await params;
    const input = copySchema.parse(await request.json());
    const { supabase, user } = await requireUser();
    const { data: source, error: sourceError } = await supabase.from("college_collections").select("description,filters_used").eq("id", collectionId).single();
    if (sourceError || !source) throw new Error("The collection is unavailable.");
    const { data: copied, error: copyError } = await supabase.from("college_collections").insert({ user_id: user.id, name: input.name, description: source.description, creation_method: "copied", filters_used: source.filters_used }).select("id,name").single();
    if (copyError || !copied) throw copyError ?? new Error("Unable to copy collection.");
    const { data: items, error: itemError } = await supabase.from("college_collection_items").select("college_id,reason,tags,position").eq("collection_id", collectionId);
    if (itemError) throw itemError;
    if (items?.length) {
      const { error } = await supabase.from("college_collection_items").insert(items.map((item) => ({ ...item, collection_id: copied.id, added_by: "user" })));
      if (error) throw error;
    }
    return NextResponse.json({ collection: copied }, { status: 201 });
  } catch (error) { return apiError(error); }
}
