import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/http";
import { requireUser } from "@/lib/supabase/server";

const profileSchema = z.object({
  displayName: z.string().trim().max(100).nullable().optional(),
  graduationYear: z.coerce.number().int().min(2024).max(2035).nullable().optional(),
  countryOfResidence: z.string().trim().max(100).nullable().optional(),
  citizenships: z.array(z.string().trim().min(2).max(100)).max(5).optional(),
  curriculum: z.string().trim().max(100).nullable().optional(),
  intendedDegreeLevel: z.enum(["undergraduate", "graduate"]).optional(),
  intendedMajors: z.array(z.string().trim().min(2).max(100)).max(8).optional(),
  preferredCountries: z.array(z.string().trim().min(2).max(100)).max(8).optional(),
  profileData: z.record(z.unknown()).optional(),
});

export async function GET() {
  try {
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase.from("student_profiles").select("*").eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    return NextResponse.json({ profile: data });
  } catch (error) { return apiError(error); }
}

export async function PUT(request: Request) {
  try {
    const profile = profileSchema.parse(await request.json());
    const { supabase, user } = await requireUser();
    const { data: existing, error: existingError } = await supabase.from("student_profiles").select("*").eq("user_id", user.id).maybeSingle();
    if (existingError) throw existingError;
    const row = {
      user_id: user.id,
      display_name: profile.displayName !== undefined ? profile.displayName : existing?.display_name ?? null,
      graduation_year: profile.graduationYear !== undefined ? profile.graduationYear : existing?.graduation_year ?? null,
      country_of_residence: profile.countryOfResidence !== undefined ? profile.countryOfResidence : existing?.country_of_residence ?? null,
      citizenships: profile.citizenships ?? existing?.citizenships ?? [],
      curriculum: profile.curriculum !== undefined ? profile.curriculum : existing?.curriculum ?? null,
      intended_degree_level: profile.intendedDegreeLevel ?? existing?.intended_degree_level ?? "undergraduate",
      intended_majors: profile.intendedMajors ?? existing?.intended_majors ?? [],
      preferred_countries: profile.preferredCountries ?? existing?.preferred_countries ?? [],
      profile_data: { ...((existing?.profile_data as Record<string, unknown> | null) ?? {}), ...(profile.profileData ?? {}) },
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await supabase.from("student_profiles").upsert(row, { onConflict: "user_id" }).select().single();
    if (error) throw error;
    return NextResponse.json({ profile: data });
  } catch (error) { return apiError(error); }
}
