import { redirect } from "next/navigation";
import { SetupRequired } from "@/components/setup-required";
import { createServerSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (!isSupabaseConfigured) return <SetupRequired />;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");
  const { data: profile } = await supabase.from("student_profiles").select("id").eq("user_id", user.id).maybeSingle();
  redirect(profile ? "/dashboard" : "/onboarding");
}
