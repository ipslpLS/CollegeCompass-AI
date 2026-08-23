import { z } from "zod";
import type { AIAction } from "@/lib/domain";

export const AI_MODELS = {
  fast: process.env.FEATHERLESS_MODEL_FAST ?? "Qwen/Qwen3.5-2B",
  extraction: process.env.FEATHERLESS_MODEL_EXTRACTION ?? "Qwen/Qwen3.5-4B",
  default: process.env.FEATHERLESS_MODEL_DEFAULT ?? "Qwen/Qwen3.5-9B",
  deep: process.env.FEATHERLESS_MODEL_DEEP ?? "openai/gpt-oss-20b",
} as const;

export function modelForAction(action: AIAction) {
  if (action === "research" || action === "requirements") return AI_MODELS.extraction;
  return AI_MODELS.default;
}

function outputContractForAction(action: AIAction) {
  const contracts: Record<AIAction, string> = {
    discover: 'Return exactly {"rankedCollegeIds":["college UUIDs from the supplied list only"],"rationale":"string","cautions":["string"]}. All keys are required; use [] when no IDs or cautions apply.',
    requirements: 'Return exactly {"items":[{"requirementId":"supplied requirement UUID","status":"met|missing|unclear|not_applicable|needs_confirmation","explanation":"string","citationIds":["supplied source UUIDs only"],"suggestsTask":true}]}. All keys on every item are required. Use [] for items or citationIds when none apply.',
    fit: 'Return exactly {"summary":"string","dimensions":[{"label":"academic|program|financial|location|timeline|admission_competitiveness","assessment":"strong|possible|unclear|risk","explanation":"string","citationIds":["supplied source UUIDs only"]}],"missingInformation":["string"]}. All keys are required. citationIds and missingInformation must be arrays of strings.',
    iterate: 'Return exactly {"recommendations":[{"action":"add_college|remove_college|move_collection|copy_collection|create_task|refresh_research|ask_user","title":"string","rationale":"string","confidence":0.0}]}. Every recommendation must include all listed keys; include collegeId only when it is a supplied college UUID.',
    question: 'Return exactly {"answer":"string","citationIds":["supplied source UUIDs only"],"inferences":["plain-string inference"]}. All three keys are required. citationIds and inferences must always be arrays of strings; use [] when none apply. Do not use objects in inferences. An empty requirements or sources list means no verified evidence was provided, not that a requirement does not exist.',
    research: 'Return exactly {"extractedFacts":[{"factType":"string","factKey":"string","valueText":"optional string","valueDate":"optional YYYY-MM-DD","confidence":0.0,"evidence":"source excerpt"}],"requirements":[{"requirementType":"academic|test|language|document|essay|portfolio|financial|visa|other","title":"string","description":"string","appliesTo":{},"isRequired":true,"confidence":0.0,"evidence":"source excerpt"}],"deadlines":[{"deadlineType":"string","applicationRound":"optional string","dueDate":"YYYY-MM-DD","notes":"optional string","confidence":0.0,"evidence":"source excerpt"}]}. All three top-level keys are required; use [] when no supported items exist.',
  };
  return contracts[action];
}

export class AIProviderError extends Error {
  constructor(message: string, public readonly status: 502 | 504 = 502) {
    super(message);
    this.name = "AIProviderError";
  }
}

type FeatherlessResponse = {
  model?: string;
  usage?: unknown;
  choices?: Array<{
    message?: {
      content?: unknown;
    };
  }>;
};

async function featherlessJsonCompletion(options: {
  model: string;
  system: string;
  prompt: string;
  temperature: number;
  maxTokens: number;
}) {
  const apiKey = process.env.FEATHERLESS_API_KEY;
  if (!apiKey) throw new Error("Featherless is not configured. Add FEATHERLESS_API_KEY to your environment.");

  let response: Response;
  try {
    response = await fetch("https://api.featherless.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
        "X-Title": "CollegeCompass-AI",
      },
      body: JSON.stringify({
        model: options.model,
        messages: [
          { role: "system", content: options.system },
          { role: "user", content: options.prompt },
        ],
        temperature: options.temperature,
        max_tokens: options.maxTokens,
        response_format: { type: "json_object" },
        // Qwen 3.5 otherwise spends the completion budget in its separate
        // reasoning channel, leaving no visible JSON for the application.
        chat_template_kwargs: { enable_thinking: false },
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new AIProviderError("The AI service took too long to respond. Please try again.", 504);
    }
    throw new AIProviderError("The AI service is temporarily unavailable. Please try again.");
  }

  if (!response.ok) {
    throw new AIProviderError("The AI service could not complete this request. Please try again.");
  }

  let payload: FeatherlessResponse;
  try {
    payload = await response.json() as FeatherlessResponse;
  } catch {
    throw new AIProviderError("The AI service returned an unreadable response. Please try again.");
  }

  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new AIProviderError("The AI service returned no usable result. Please try again.");
  }

  return { content, model: payload.model ?? options.model, usage: payload.usage };
}

export async function generateValidatedJson<T extends z.ZodTypeAny>(options: {
  action: AIAction;
  prompt: string;
  schema: T;
  system: string;
  model?: string;
}) {
  const model = options.model ?? modelForAction(options.action);
  const completion = await featherlessJsonCompletion({
    model,
    temperature: options.action === "research" ? 0 : 0.2,
    maxTokens: options.action === "question" ? 2200 : 3000,
    system: `${options.system}\n\n${outputContractForAction(options.action)}\nReturn one valid JSON object only. Never invent identifiers, evidence, or citations.`,
    prompt: options.prompt,
  });

  let json: unknown;
  try {
    json = JSON.parse(completion.content);
  } catch {
    throw new AIProviderError("The AI service returned an invalid structured result. Please try again.");
  }
  try {
    return { data: options.schema.parse(json), model: completion.model, usage: completion.usage };
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new AIProviderError("The AI service returned an incomplete result. Please try again.");
    }
    throw error;
  }
}
