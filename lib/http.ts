import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AIProviderError } from "@/lib/ai";
import { WebSearchError } from "@/lib/tavily";

export function apiError(error: unknown) {
  const message = error instanceof Error ? error.message : "Unexpected server error.";
  const status = error instanceof AIProviderError || error instanceof WebSearchError ? error.status : error instanceof ZodError ? 400 : message === "Unauthorized" ? 401 : 400;
  return NextResponse.json({ error: message }, { status });
}
