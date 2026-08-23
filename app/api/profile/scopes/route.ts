import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { profileScopeSchema, profileScopeUpdateSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase/server";

const normalizedName = (name: string) => name.trim().toLocaleLowerCase();

export async function GET() {
  try {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.from("student_data_scopes").select("id,name,included_sections,excluded_sections,is_default").order("is_default", { ascending: false }).order("updated_at", { ascending: false });
    if (error) throw error;
    const seen = new Set<string>();
    const scopes = (data ?? []).filter((scope) => {
      const name = normalizedName(scope.name);
      if (seen.has(name)) return false;
      seen.add(name);
      return true;
    });
    return NextResponse.json({ scopes });
  } catch (error) { return apiError(error); }
}

export async function POST(request: Request) {
  try {
    const payload = profileScopeSchema.parse(await request.json());
    const { supabase, user } = await requireUser();
    if (payload.isDefault) {
      const { error } = await supabase.from("student_data_scopes").update({ is_default: false }).eq("user_id", user.id).eq("is_default", true);
      if (error) throw error;
    }
    const { data, error } = await supabase.from("student_data_scopes").insert({ user_id: user.id, name: payload.name, included_sections: payload.includedSections, excluded_sections: payload.excludedSections, is_default: payload.isDefault }).select().single();
    if (error) throw error;
    return NextResponse.json({ scope: data }, { status: 201 });
  } catch (error) { return apiError(error); }
}

export async function PUT(request: Request) {
  try {
    const payload = profileScopeUpdateSchema.parse(await request.json());
    const { supabase, user } = await requireUser();
    if (payload.isDefault) {
      const { error } = await supabase.from("student_data_scopes").update({ is_default: false }).eq("user_id", user.id).eq("is_default", true).neq("id", payload.id);
      if (error) throw error;
    }
    const { data, error } = await supabase.from("student_data_scopes").update({ name: payload.name, included_sections: payload.includedSections, excluded_sections: payload.excludedSections, is_default: payload.isDefault }).eq("id", payload.id).eq("user_id", user.id).select("id,name,included_sections,excluded_sections,is_default").maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("The data scope is unavailable.");
    return NextResponse.json({ scope: data });
  } catch (error) { return apiError(error); }
}
