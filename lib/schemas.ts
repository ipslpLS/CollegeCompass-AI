import { z } from "zod";
import { PROFILE_SECTIONS } from "@/lib/domain";

export const collectionSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional().default(""),
  creationMethod: z.enum(["manual", "filter", "ai_search", "copied", "import"]).default("manual"),
});

export const collectionItemsSchema = z.object({ collegeIds: z.array(z.string().uuid()).min(1).max(40) });

export const profileScopeSchema = z.object({
  name: z.string().trim().min(2).max(80),
  includedSections: z.array(z.enum(PROFILE_SECTIONS)).min(1),
  excludedSections: z.array(z.enum(PROFILE_SECTIONS)).default([]),
  isDefault: z.boolean().default(false),
});

export const profileScopeUpdateSchema = profileScopeSchema.extend({ id: z.string().uuid() });

export const taskSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional(),
  collegeId: z.string().uuid().nullable().optional(),
  sourceRequirementId: z.string().uuid().nullable().optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  dueDate: z.string().date().nullable().optional(),
});

export const researchRequestSchema = z.object({
  collectionId: z.string().uuid(),
  collegeId: z.string().uuid(),
  url: z.string().url().max(2048),
  title: z.string().trim().min(2).max(240).optional(),
  topics: z.array(z.enum(["deadlines", "requirements", "testing", "language", "financial_aid", "programs"])).min(1).max(6),
});

export const researchSearchSchema = z.object({
  collectionId: z.string().uuid(),
  collegeId: z.string().uuid(),
  // A blank query intentionally falls back to the college-specific default.
  // Very short fragments are treated the same way rather than producing a
  // validation error after the student clicks the search button.
  query: z.string().trim().max(500).optional().transform((value) => value && value.length >= 3 ? value : ""),
});

export const aiActionSchema = z.object({
  action: z.enum(["discover", "requirements", "fit", "iterate", "question"]),
  collectionId: z.string().uuid().nullable().optional(),
  scopeId: z.string().uuid().nullable().optional(),
  prompt: z.string().trim().min(3).max(3000),
});

export const collectionUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  isArchived: z.boolean().optional(),
});

export const iterateOutputSchema = z.object({
  recommendations: z.array(z.object({
    action: z.enum(["add_college", "remove_college", "move_collection", "copy_collection", "create_task", "refresh_research", "ask_user"]),
    collegeId: z.string().uuid().optional(),
    title: z.string().min(1).max(200),
    rationale: z.string().min(1).max(900),
    confidence: z.number().min(0).max(1),
  })).max(12),
});

const citationId = z.string().uuid();

export const discoverOutputSchema = z.object({
  rankedCollegeIds: z.array(z.string().uuid()).max(20),
  rationale: z.string().max(1600),
  cautions: z.array(z.string().max(280)).max(6),
});

export const requirementsOutputSchema = z.object({
  items: z.array(z.object({
    requirementId: z.string().uuid(),
    status: z.enum(["met", "missing", "unclear", "not_applicable", "needs_confirmation"]),
    explanation: z.string().max(800),
    citationIds: z.array(citationId).max(8),
    suggestsTask: z.boolean(),
  })).max(100),
});

export const fitOutputSchema = z.object({
  summary: z.string().max(1800),
  dimensions: z.array(z.object({
    label: z.enum(["academic", "program", "financial", "location", "timeline", "admission_competitiveness"]),
    assessment: z.enum(["strong", "possible", "unclear", "risk"]),
    explanation: z.string().max(600),
    citationIds: z.array(citationId).max(8),
  })).min(1).max(6),
  missingInformation: z.array(z.string().max(300)).max(8),
});

export const questionOutputSchema = z.object({
  answer: z.string().max(2400),
  citationIds: z.array(citationId).max(12),
  inferences: z.array(z.string().max(400)).max(6),
});

export const researchExtractionSchema = z.object({
  extractedFacts: z.array(z.object({
    factType: z.string().min(1).max(80),
    factKey: z.string().min(1).max(120),
    valueText: z.string().max(2000).optional(),
    valueDate: z.string().date().optional(),
    confidence: z.number().min(0).max(1),
    evidence: z.string().min(1).max(700),
  })).max(60),
  requirements: z.array(z.object({
    requirementType: z.enum(["academic", "test", "language", "document", "essay", "portfolio", "financial", "visa", "other"]),
    title: z.string().min(1).max(200),
    description: z.string().min(1).max(2000),
    appliesTo: z.record(z.unknown()).default({}),
    isRequired: z.boolean(),
    confidence: z.number().min(0).max(1),
    evidence: z.string().min(1).max(700),
  })).max(60),
  deadlines: z.array(z.object({
    deadlineType: z.string().min(1).max(80),
    applicationRound: z.string().max(100).optional(),
    dueDate: z.string().date(),
    notes: z.string().max(1000).optional(),
    confidence: z.number().min(0).max(1),
    evidence: z.string().min(1).max(700),
  })).max(30),
});
