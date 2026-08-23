import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { taskSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase/server";

export async function GET() {
  try {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.from("action_items").select("id,title,description,status,priority,due_date,college_id,colleges(name)").not("status", "in", "(done,dismissed)").order("due_date", { ascending: true, nullsFirst: false }).limit(50);
    if (error) throw error;
    return NextResponse.json({ tasks: data });
  } catch (error) { return apiError(error); }
}

export async function POST(request: Request) {
  try {
    const payload = taskSchema.parse(await request.json());
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase.from("action_items").insert({
      user_id: user.id,
      college_id: payload.collegeId ?? null,
      source_requirement_id: payload.sourceRequirementId ?? null,
      title: payload.title,
      description: payload.description ?? null,
      priority: payload.priority,
      due_date: payload.dueDate ?? null,
    }).select().single();
    if (error) throw error;
    return NextResponse.json({ task: data }, { status: 201 });
  } catch (error) { return apiError(error); }
}
