import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { PROFILE_SCOPE_PRESETS } from "@/lib/profile-scopes";
import { requireUser } from "@/lib/supabase/server";

const normalizedName = (name: string) => name.trim().toLocaleLowerCase();

export async function POST() {
  try {
    const { supabase, user } = await requireUser();
    const { data: existing, error: existingError } = await supabase.from("student_data_scopes").select("name,is_default").eq("user_id", user.id);
    if (existingError) throw existingError;
    const existingNames = new Set((existing ?? []).map((scope) => normalizedName(scope.name)));
    const hasDefault = Boolean(existing?.some((scope) => scope.is_default));
    const missing = PROFILE_SCOPE_PRESETS.filter((scope) => !existingNames.has(normalizedName(scope.name)));
    if (missing.length) {
      const { error } = await supabase.from("student_data_scopes").insert(missing.map((scope) => ({ user_id: user.id, name: scope.name, included_sections: scope.includedSections, excluded_sections: scope.excludedSections, is_default: scope.isDefault && !hasDefault })));
      if (error) throw error;
    }
    return NextResponse.json({ created: missing.length });
  } catch (error) { return apiError(error); }
}
