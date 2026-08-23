import { describe, expect, it } from "vitest";
import { discoverOutputSchema, profileScopeUpdateSchema, researchExtractionSchema } from "@/lib/schemas";

describe("AI output contracts", () => {
  it("rejects an untrusted discover payload with invalid college IDs", () => {
    expect(() => discoverOutputSchema.parse({ rankedCollegeIds: ["not-a-uuid"], rationale: "x", cautions: [] })).toThrow();
  });

  it("requires evidence for extracted facts", () => {
    expect(() => researchExtractionSchema.parse({ extractedFacts: [{ factType: "deadline", factKey: "regular", confidence: 0.8 }], requirements: [], deadlines: [] })).toThrow();
  });

  it("requires a scope ID when updating a reusable data scope", () => {
    expect(() => profileScopeUpdateSchema.parse({ name: "Custom planning scope", includedSections: ["academics"] })).toThrow();
  });
});
