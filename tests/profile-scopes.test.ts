import { describe, expect, it } from "vitest";
import { DEFAULT_SCOPE_SECTIONS, PROFILE_SCOPE_PRESETS, scopeDescription } from "@/lib/profile-scopes";

describe("recommended student data scopes", () => {
  it("provides distinct scopes for each admissions workflow", () => {
    expect(PROFILE_SCOPE_PRESETS.map((scope) => scope.name)).toEqual([
      "Basic profile",
      "Requirements checklist",
      "Academic fit",
      "Financial planning",
      "Application strategy",
      "Full application profile",
    ]);
  });

  it("keeps the basic profile limited to discovery and research context", () => {
    expect(DEFAULT_SCOPE_SECTIONS).toEqual(["identity", "academics", "preferences"]);
    expect(scopeDescription("Financial planning")).toContain("financial-aid");
  });
});
