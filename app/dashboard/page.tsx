import { redirect } from "next/navigation";
import { Dashboard } from "@/components/workspace";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { getWorkspaceSummary } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  if (!isSupabaseConfigured) redirect("/");
  const workspace = await getWorkspaceSummary().catch(() => redirect("/login"));
  if (!workspace.profileReady) redirect("/onboarding");
  return <Dashboard workspace={workspace} />;
}
