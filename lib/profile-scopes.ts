import type { ProfileSection } from "@/lib/domain";

export type ProfileScopePreset = {
  name: string;
  description: string;
  includedSections: ProfileSection[];
  excludedSections: ProfileSection[];
  isDefault: boolean;
};

export const PROFILE_SCOPE_PRESETS: ProfileScopePreset[] = [
  { name: "Basic profile", description: "Discover colleges and research public university pages.", includedSections: ["identity", "academics", "preferences"], excludedSections: ["tests", "activities", "awards", "financial", "essays"], isDefault: true },
  { name: "Requirements checklist", description: "Check eligibility, documents, tests, and deadlines.", includedSections: ["identity", "academics", "tests", "preferences"], excludedSections: ["activities", "awards", "financial", "essays"], isDefault: false },
  { name: "Academic fit", description: "Compare programs with your academics, tests, and preferences.", includedSections: ["identity", "academics", "tests", "preferences"], excludedSections: ["activities", "awards", "financial", "essays"], isDefault: false },
  { name: "Financial planning", description: "Assess affordability and financial-aid needs.", includedSections: ["identity", "academics", "preferences", "financial"], excludedSections: ["tests", "activities", "awards", "essays"], isDefault: false },
  { name: "Application strategy", description: "Plan essays, activities, awards, and application positioning.", includedSections: ["identity", "academics", "tests", "activities", "awards", "preferences", "essays"], excludedSections: ["financial"], isDefault: false },
  { name: "Full application profile", description: "Use every saved profile section for comprehensive guidance.", includedSections: ["identity", "academics", "tests", "activities", "awards", "preferences", "financial", "essays"], excludedSections: [], isDefault: false },
];

export const DEFAULT_SCOPE_SECTIONS = PROFILE_SCOPE_PRESETS[0].includedSections;

export function scopeDescription(name: string) {
  return PROFILE_SCOPE_PRESETS.find((scope) => scope.name === name)?.description ?? "Use the profile sections you selected for this saved scope.";
}
