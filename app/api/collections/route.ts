import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { collectionSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase/server";

export async function GET() {
  try {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.from("college_collections").select("id,name,description,creation_method,updated_at,college_collection_items(count)").eq("is_archived", false).order("updated_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json({ collections: data });
  } catch (error) { return apiError(error); }
}

export async function POST(request: Request) {
  try {
    const payload = collectionSchema.parse(await request.json());
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase.from("college_collections").insert({
      user_id: user.id,
      name: payload.name,
      description: payload.description || null,
      creation_method: payload.creationMethod,
    }).select("id,name,description,creation_method,updated_at").single();
    if (error) throw error;
    return NextResponse.json({ collection: data }, { status: 201 });
  } catch (error) { return apiError(error); }
}
