import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { collectionUpdateSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: Promise<{ collectionId: string }> }) {
  try {
    const { collectionId } = await params;
    const { supabase } = await requireUser();
    const { data, error } = await supabase.from("college_collections").select("id,name,description,updated_at,college_collection_items(college_id,colleges(id,name,country,city,website_url,programs(name,degree_level,tags)))").eq("id", collectionId).single();
    if (error) throw error;
    return NextResponse.json({ collection: data });
  } catch (error) { return apiError(error); }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ collectionId: string }> }) {
  try {
    const { collectionId } = await params;
    const input = collectionUpdateSchema.parse(await request.json());
    const { supabase } = await requireUser();
    const updates: Record<string, unknown> = {};
    if (input.name !== undefined) updates.name = input.name;
    if (input.description !== undefined) updates.description = input.description;
    if (input.isArchived !== undefined) updates.is_archived = input.isArchived;
    const { data, error } = await supabase.from("college_collections").update(updates).eq("id", collectionId).select("id,name,description,is_archived").single();
    if (error) throw error;
    return NextResponse.json({ collection: data });
  } catch (error) { return apiError(error); }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ collectionId: string }> }) {
  try {
    const { collectionId } = await params;
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase.from("college_collections").delete().eq("id", collectionId).eq("user_id", user.id).select("id").maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("The collection is unavailable or has already been deleted.");
    return NextResponse.json({ deleted: data.id });
  } catch (error) { return apiError(error); }
}
