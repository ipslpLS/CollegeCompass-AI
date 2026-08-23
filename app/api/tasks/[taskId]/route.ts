import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/http";
import { requireUser } from "@/lib/supabase/server";

const patchSchema = z.object({
  status: z.enum(["todo", "in_progress", "done", "blocked", "dismissed"]).optional(),
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  dueDate: z.string().date().nullable().optional(),
}).refine((value) => Object.keys(value).length > 0);

export async function PATCH(request: Request, { params }: { params: Promise<{ taskId: string }> }) {
  try {
    const { taskId } = await params;
    const input = patchSchema.parse(await request.json());
    const { supabase } = await requireUser();
    const { dueDate, ...updates } = input;
    const { data, error } = await supabase.from("action_items").update({ ...updates, ...(dueDate !== undefined ? { due_date: dueDate } : {}) }).eq("id", taskId).select().single();
    if (error) throw error;
    return NextResponse.json({ task: data });
  } catch (error) { return apiError(error); }
}
