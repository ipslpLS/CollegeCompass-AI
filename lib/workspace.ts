import type { WorkspaceSummary } from "@/lib/domain";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Row = Record<string, unknown>;

export async function getWorkspaceSummary(): Promise<WorkspaceSummary> {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const [{ data: profile }, { data: collections }, { data: tasks }] = await Promise.all([
    supabase.from("student_profiles").select("id").eq("user_id", user.id).maybeSingle(),
    supabase.from("college_collections").select("id,name,updated_at,college_collection_items(count)").eq("is_archived", false).order("updated_at", { ascending: false }),
    supabase.from("action_items").select("id,title,due_date,priority,status,colleges(name)").eq("user_id", user.id).not("status", "in", "(done,dismissed)").order("due_date", { ascending: true, nullsFirst: false }).limit(6),
  ]);

  const collectionRows = (collections ?? []) as unknown as Row[];
  const collegeIds = collectionRows.map((collection) => collection.id as string);
  const { data: items } = collegeIds.length ? await supabase.from("college_collection_items").select("college_id").in("collection_id", collegeIds) : { data: [] };
  const selectedCollegeIds = ((items ?? []) as unknown as Row[]).map((item) => item.college_id as string);
  const { data: deadlines } = selectedCollegeIds.length ? await supabase.from("deadlines").select("id,due_date,application_round,colleges(name)").in("college_id", selectedCollegeIds).is("superseded_by", null).gte("due_date", new Date().toISOString().slice(0, 10)).order("due_date", { ascending: true }).limit(3) : { data: [] };

  return {
    profileReady: Boolean(profile),
    activeCollections: collectionRows.map((collection) => ({ id: collection.id as string, name: collection.name as string, count: (((collection.college_collection_items as Row[] | undefined)?.[0]?.count as number | undefined) ?? 0), updatedAt: new Date(collection.updated_at as string).toLocaleDateString("en", { month: "short", day: "numeric" }) })),
    nextTasks: ((tasks ?? []) as unknown as Row[]).map((task) => ({ id: task.id as string, title: task.title as string, dueDate: task.due_date as string | null, priority: task.priority as string, status: task.status as WorkspaceSummary["nextTasks"][number]["status"], collegeName: ((task.colleges as Row | null)?.name as string | undefined) })),
    urgentDeadlines: ((deadlines ?? []) as unknown as Row[]).map((deadline) => ({ id: deadline.id as string, collegeName: ((deadline.colleges as Row | null)?.name as string | undefined) ?? "College", dueDate: deadline.due_date as string, round: deadline.application_round as string | null })),
    missingRequirements: ((tasks ?? []) as unknown as Row[]).filter((task) => task.status === "todo").length,
  };
}
