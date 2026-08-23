import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { requireUser } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const { supabase } = await requireUser();
    const { searchParams } = new URL(request.url);
    const collegeId = searchParams.get("id");
    const country = searchParams.get("country")?.trim();
    const city = searchParams.get("city")?.trim();
    const major = searchParams.get("major")?.trim();
    const degree = searchParams.get("degree")?.trim();
    const query = searchParams.get("query")?.trim();
    const requestedPage = Number.parseInt(searchParams.get("page") ?? "0", 10);
    const requestedPageSize = Number.parseInt(searchParams.get("pageSize") ?? "24", 10);
    const page = Number.isFinite(requestedPage) ? Math.max(0, requestedPage) : 0;
    const pageSize = Number.isFinite(requestedPageSize) ? Math.min(48, Math.max(1, requestedPageSize)) : 24;
    const hasProgramFilter = Boolean(major || degree);
    let queryBuilder = supabase
      .from("colleges")
      .select(`id,name,country,city,website_url,programs${hasProgramFilter ? "!inner" : ""}(name,degree_level,tags)`, { count: "exact" })
      .order("name");
    if (collegeId) queryBuilder = queryBuilder.eq("id", collegeId);
    if (country) queryBuilder = queryBuilder.ilike("country", `%${country}%`);
    if (city) queryBuilder = queryBuilder.ilike("city", `%${city}%`);
    if (query) queryBuilder = queryBuilder.ilike("name", `%${query}%`);
    if (major) queryBuilder = queryBuilder.ilike("programs.name", `%${major}%`);
    if (degree) queryBuilder = queryBuilder.eq("programs.degree_level", degree);
    if (!collegeId) queryBuilder = queryBuilder.range(page * pageSize, page * pageSize + pageSize - 1);
    const { data, error, count } = await queryBuilder;
    if (error) throw error;
    const colleges = data ?? [];
    return NextResponse.json({
      colleges,
      page,
      pageSize,
      total: count ?? colleges.length,
      hasMore: collegeId ? false : page * pageSize + colleges.length < (count ?? 0),
    });
  } catch (error) { return apiError(error); }
}
