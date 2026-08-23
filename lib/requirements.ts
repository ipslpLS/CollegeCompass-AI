import type { RequirementStatus } from "@/lib/domain";

type Requirement = { applies_to: Record<string, unknown>; requirement_type: string; is_required: boolean };
type Profile = { citizenships?: string[]; curriculum?: string | null; intended_degree_level?: string; profile_data?: Record<string, unknown> };

export function determineRequirementStatus(requirement: Requirement, profile: Profile): RequirementStatus {
  const applies = requirement.applies_to ?? {};
  const requiredCitizenships = Array.isArray(applies.citizenship) ? applies.citizenship : [];
  if (requiredCitizenships.length > 0 && !(profile.citizenships ?? []).some((value) => requiredCitizenships.includes(value))) return "not_applicable";
  if (typeof applies.degree_level === "string" && profile.intended_degree_level && applies.degree_level !== profile.intended_degree_level) return "not_applicable";
  if (requirement.requirement_type === "language") {
    const tests = profile.profile_data?.tests;
    const hasTestInfo = Array.isArray(tests) ? tests.length > 0 : typeof tests === "object" && tests !== null && Object.values(tests as Record<string, unknown>).some((value) => typeof value === "string" && value.trim().length > 0);
    return hasTestInfo ? "needs_confirmation" : "missing";
  }
  if (requirement.requirement_type === "document") {
    const documents = profile.profile_data?.documents;
    return Array.isArray(documents) && documents.length > 0 ? "needs_confirmation" : "missing";
  }
  return requirement.is_required ? "unclear" : "not_applicable";
}

export function deadlineRisk(dueDate: string, today = new Date()): "overdue" | "urgent" | "upcoming" {
  const days = (new Date(`${dueDate}T00:00:00Z`).getTime() - Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())) / 86_400_000;
  if (days < 0) return "overdue";
  if (days <= 30) return "urgent";
  return "upcoming";
}
