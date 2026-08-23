import { describe, expect, it } from "vitest";
import { deadlineRisk, determineRequirementStatus } from "@/lib/requirements";

describe("requirements logic", () => {
  it("marks a mismatched degree-level requirement as not applicable", () => {
    expect(determineRequirementStatus({ applies_to: { degree_level: "graduate" }, requirement_type: "academic", is_required: true }, { intended_degree_level: "undergraduate" })).toBe("not_applicable");
  });

  it("marks a language requirement without a test record as missing", () => {
    expect(determineRequirementStatus({ applies_to: {}, requirement_type: "language", is_required: true }, { profile_data: {} })).toBe("missing");
  });

  it("surfaces urgent and overdue deadlines", () => {
    const today = new Date("2026-08-21T12:00:00Z");
    expect(deadlineRisk("2026-08-20", today)).toBe("overdue");
    expect(deadlineRisk("2026-08-30", today)).toBe("urgent");
    expect(deadlineRisk("2026-11-01", today)).toBe("upcoming");
  });
});
