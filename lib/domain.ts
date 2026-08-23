export const PROFILE_SECTIONS = [
  "identity",
  "academics",
  "tests",
  "activities",
  "awards",
  "preferences",
  "financial",
  "essays",
] as const;

export type ProfileSection = (typeof PROFILE_SECTIONS)[number];
export type RequirementStatus = "met" | "missing" | "unclear" | "not_applicable" | "needs_confirmation";
export type TaskStatus = "todo" | "in_progress" | "done" | "blocked" | "dismissed";
export type AIAction = "discover" | "research" | "requirements" | "fit" | "iterate" | "question";

export type CollegeCard = {
  id: string;
  name: string;
  country: string;
  city: string | null;
  website_url: string | null;
  programs?: { name: string; degree_level: string; tags: string[] }[];
  researchStatus?: "not_researched" | "complete" | "needs_review" | "stale";
};

export type WorkspaceSummary = {
  profileReady: boolean;
  activeCollections: { id: string; name: string; count: number; updatedAt: string }[];
  nextTasks: { id: string; title: string; dueDate: string | null; priority: string; status: TaskStatus; collegeName?: string }[];
  urgentDeadlines: { id: string; collegeName: string; dueDate: string; round: string | null }[];
  missingRequirements: number;
};
