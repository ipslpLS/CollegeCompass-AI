# Used AI Models Skill

Model-selection and Featherless API implementation guidance for the AI college-admission web app.

This document complements:

- `main-features-skill.md`, which defines the product workflows;
- `project-data-strucutre-skill.md`, which defines the durable data structures and AI action/result records.

The goal is to use the **smallest model that can reliably perform each task**, keep deterministic logic outside the LLM, and escalate to a larger model only when a feature genuinely needs deeper cross-source or multi-constraint reasoning.

> Research status: Featherless documentation and model catalog checked on 2026-08-21.

---

## Core Principle

Do not use one large model for every feature.

Use four model roles:

```text
FAST / ROUTING
Qwen/Qwen3.5-2B
        |
        | simple classification, normalization, intent parsing
        v
EXTRACTION
Qwen/Qwen3.5-4B
        |
        | source -> structured facts, requirements, tasks
        v
DEFAULT REASONING
Qwen/Qwen3.5-9B
        |
        | Discover, Fit, Iterate, Ask AI, cross-source explanation
        v
DEEP ESCALATION
openai/gpt-oss-20b
        |
        | difficult synthesis, conflicting evidence, complex final comparisons
        v
structured result -> validation -> database
```

Optional retrieval model:

```text
Qwen/Qwen3-Embedding-0.6B
```

Use it only if semantic retrieval across stored source chunks becomes useful. It is not required for the first MVP.

---

# Recommended Model Registry

Keep model IDs in server-side configuration rather than scattering them throughout feature code.

```ts
export const AI_MODELS = {
  fast: "Qwen/Qwen3.5-2B",
  extraction: "Qwen/Qwen3.5-4B",
  default: "Qwen/Qwen3.5-9B",
  deep: "openai/gpt-oss-20b",
  embedding: "Qwen/Qwen3-Embedding-0.6B",
} as const;
```

Recommended environment variables:

```bash
FEATHERLESS_API_KEY=...

FEATHERLESS_MODEL_FAST=Qwen/Qwen3.5-2B
FEATHERLESS_MODEL_EXTRACTION=Qwen/Qwen3.5-4B
FEATHERLESS_MODEL_DEFAULT=Qwen/Qwen3.5-9B
FEATHERLESS_MODEL_DEEP=openai/gpt-oss-20b
FEATHERLESS_MODEL_EMBEDDING=Qwen/Qwen3-Embedding-0.6B
```

This makes it possible to replace a model later without rewriting feature logic.

---

# Why These Models

## 1. Fast Model — `Qwen/Qwen3.5-2B`

Featherless currently lists this as a warm 2B model with 32K context and tool-calling support.

Use it for tasks where the answer is short, local, and easy to validate.

Good uses:

- classify a user request;
- detect the requested feature;
- map natural language to known enums;
- normalize country, major, degree-level, or preference labels;
- identify what profile sections are needed;
- summarize a short database result;
- generate a short UI explanation;
- convert a small free-text command into a simple operation.

Do **not** use it for:

- final Fit analysis;
- multi-college ranking;
- difficult admissions-policy interpretation;
- cross-source contradiction resolution;
- high-stakes factual extraction without validation.

Concurrency cost on its current Featherless model page: **1 unit**.

---

## 2. Extraction Model — `Qwen/Qwen3.5-4B`

Featherless currently lists this as a warm 4B model with 32K context and tool-calling support.

This should be the app's primary **structured-data worker**.

Use it for:

- source text -> `college_facts`;
- source text -> `requirements`;
- source text -> `deadlines`;
- source text -> program metadata;
- student free text -> structured profile fields;
- natural-language Discover request -> candidate filter object;
- AI result -> proposed `action_items`;
- source labeling and short evidence summaries;
- requirement applicability explanation when the deterministic rule is already known.

The 4B model should generally see **one bounded source or one bounded task at a time** rather than an entire College Collection.

Concurrency cost on its current Featherless model page: **1 unit**.

### Text-only fallback

If the application later wants a strictly text-oriented instruction model rather than Qwen3.5's multimodal family, use:

```text
Qwen/Qwen3-4B-Instruct-2507
```

Featherless currently lists it as a warm 4B text-generation model with 32K context, tool calling, and a 1-unit concurrency cost.

---

## 3. Default Reasoning Model — `Qwen/Qwen3.5-9B`

This should be the main model users feel they are interacting with.

Featherless currently lists it as a warm 9B model with 32K context and tool-calling support. It still falls in Featherless's small-model concurrency category and currently costs **1 concurrent unit per request**.

Use it for:

- Discover ranking and explanations;
- comparing colleges;
- qualitative Fit analysis;
- explaining ambiguous requirements;
- Iterate recommendations;
- scoped Ask AI questions;
- cross-source research summaries;
- identifying missing information that would materially change a result;
- reasoning across several structured facts without needing frontier-scale inference.

This should handle most user-facing AI work.

---

## 4. Deep Escalation Model — `openai/gpt-oss-20b`

Featherless currently lists `openai/gpt-oss-20b` as a warm approximately 20B model with 32K context and a **2-unit concurrency cost**.

Use it only when the 9B model is not enough.

Good escalation cases:

- several sources contradict one another;
- a policy contains multiple nested exceptions;
- a final shortlist comparison has many interacting constraints;
- a user asks for a careful synthesis across many colleges;
- Iterate needs to optimize several goals at once;
- the 9B model returns `needs_deeper_reasoning: true`;
- the application detects low confidence after validation.

Do not use it for routine extraction or simple explanations.

For the hackathon/MVP, this tier should probably account for **less than 10–15% of AI calls**.

---

## 5. Optional Embedding Model — `Qwen/Qwen3-Embedding-0.6B`

Featherless provides OpenAI-compatible embeddings at:

```text
POST /v1/embeddings
```

`Qwen/Qwen3-Embedding-0.6B` is currently listed as a warm 0.6B embedding model with 32K context.

Use it later for:

- retrieving relevant source chunks for Ask AI;
- finding semantically related requirements;
- searching research notes when exact keyword search is insufficient;
- finding prior AI results relevant to the current question.

Do not add embeddings merely because the app uses AI.

For the first MVP, PostgreSQL filters/full-text search plus explicit foreign-key relationships may be enough.

---

# Feature-to-Model Map

## Summary

| Feature | Primary model | Escalation | Deterministic app responsibility |
|---|---|---|---|
| Onboarding | 2B | 4B | forms, required fields, profile storage |
| Profile parsing | 4B | 9B | schema validation, permissions, save |
| Collections | none / 2B | 4B | CRUD, membership, copy/archive |
| Discover | 9B | 20B | hard filters, sorting, DB query |
| Research extraction | 4B | 9B | fetching/search, source storage, validation |
| Research synthesis | 9B | 20B | provenance, source freshness |
| Requirements | 4B + rules | 9B | applicability rules, statuses, deadlines |
| Fit | 9B | 20B | objective checks and derived metrics |
| Iterate | 9B | 20B | collection/task writes after confirmation |
| Ask AI | 9B | 20B | scoped retrieval and permissions |
| Tasks | 4B | 9B | due dates, persistence, status |
| Dashboard | none / 2B | 4B | aggregation, urgency, counts |
| Sources | none / 4B | 9B | provenance, hashes, staleness |
| Semantic retrieval | Embedding 0.6B | Embedding 4B/8B later | vector storage/query |

---

# Feature Guidance

## Onboarding

### Use AI for

- understanding a free-text first goal;
- mapping a phrase such as `"I want affordable CS schools in Europe"` into:
  - intended major;
  - preferred region;
  - affordability preference;
  - likely next feature.

### Model

```text
Qwen/Qwen3.5-2B
```

### Do not use AI for

- required form fields;
- checking whether graduation year is present;
- saving profile fields;
- choosing which database row belongs to the user.

Example output:

```json
{
  "goal": "discover",
  "intended_major": "computer_science",
  "preferred_region": "Europe",
  "preferences_detected": ["affordability"]
}
```

---

## Student Profile Parsing

If the user types or uploads unstructured information that should become profile data, use the extraction tier.

### Model

```text
Qwen/Qwen3.5-4B
```

### Example tasks

```text
"SAT 1470, Romanian Baccalaureate, interested in CS and mathematics"
```

becomes a candidate structured object such as:

```json
{
  "tests": {
    "sat": 1470
  },
  "curriculum": "Romanian Baccalaureate",
  "intended_majors": [
    "computer_science",
    "mathematics"
  ]
}
```

The server validates the object before changing `student_profiles`.

---

## Collections

Most Collection operations require no AI.

### No AI

Use normal application code for:

- create collection;
- rename;
- archive;
- copy;
- add college;
- remove college;
- reorder;
- apply explicit filters.

### Optional model

```text
Qwen/Qwen3.5-2B
```

Use only when the user enters a natural-language command such as:

```text
"Copy my Europe list and call the new one Affordable Europe."
```

The model should return an **intent**, not directly mutate the database.

Example:

```json
{
  "operation": "copy_collection",
  "source_collection_name": "Europe",
  "new_collection_name": "Affordable Europe"
}
```

The app resolves IDs and performs the actual write.

---

# Discover

Discover consists of two distinct operations.

## A. Interpret fuzzy intent

Model:

```text
Qwen/Qwen3.5-4B
```

Example:

```text
"I want English-taught CS programs in Europe, not too expensive, in a lively city."
```

Candidate output:

```json
{
  "hard_filters": {
    "degree_level": "undergraduate",
    "language": "English",
    "program_tags": ["computer_science"],
    "region": "Europe"
  },
  "soft_preferences": [
    "affordable",
    "urban_or_lively"
  ],
  "unknowns": [
    "maximum_tuition"
  ]
}
```

The database applies the hard filters.

## B. Rank and explain matching colleges

Model:

```text
Qwen/Qwen3.5-9B
```

Input should contain only the filtered candidates and relevant sourced facts.

The model may:

- rank;
- group;
- explain tradeoffs;
- flag uncertainty;
- suggest which candidates need more research.

It should not silently replace the deterministic filter.

## Escalation

Use:

```text
openai/gpt-oss-20b
```

only for unusually complex multi-objective ranking.

---

# Research

Research is a pipeline, not a single LLM call.

```text
search/fetch source
    ->
store CollegeSource
    ->
extract one source
    ->
validate
    ->
store candidate facts
    ->
cross-source synthesis
```

## Important

**Featherless does not replace your web-search/fetch layer.**

Your server should gather the source content using the app's search/browser/retrieval system. The LLM receives the retrieved text and extracts or summarizes it.

## Source extraction

Model:

```text
Qwen/Qwen3.5-4B
```

Run one bounded extraction per source or per source section.

Good extraction targets:

- deadlines;
- application rounds;
- testing policy;
- English-language requirements;
- international-applicant rules;
- tuition;
- aid;
- program availability;
- essays;
- required documents.

The model should return IDs already provided by the server rather than inventing database IDs.

## Cross-source summary

Model:

```text
Qwen/Qwen3.5-9B
```

Use only after the source-level facts have been extracted.

## Contradictory evidence

Escalate to:

```text
openai/gpt-oss-20b
```

The result should still say that sources conflict rather than fabricating certainty.

---

# Requirements

Requirements should be **rules first, LLM second**.

```text
student snapshot
      +
sourced requirement
      |
      v
deterministic applicability check
      |
      +--> obvious -> status
      |
      +--> ambiguous -> AI explanation
```

## Deterministic code should decide

When encoded explicitly:

- citizenship category;
- degree level;
- program;
- required/optional flag;
- application round;
- deadline comparison;
- whether a known test score meets a numeric minimum;
- whether a required document is already marked complete.

## AI should handle

- ambiguous policy wording;
- exceptions;
- explanation;
- missing-information detection;
- `"needs confirmation"` cases.

### Primary model

```text
Qwen/Qwen3.5-4B
```

### Escalation

```text
Qwen/Qwen3.5-9B
```

Use 9B when policy language is genuinely conditional or several requirements interact.

The output should map directly to `RequirementsOutput` from `project-data-strucutre-skill.md`.

---

# Fit

Fit is one of the features where the stronger default model is justified.

## First run deterministic checks

Examples:

- academic values vs sourced ranges;
- required test completed;
- tuition above/below user's explicit budget;
- program exists;
- deadline already passed;
- location matches explicit preference.

## Then use AI for qualitative synthesis

### Primary model

```text
Qwen/Qwen3.5-9B
```

The model receives:

- selected Student Profile Snapshot;
- selected Student Data Scope;
- deterministic check results;
- current sourced facts;
- requirements;
- deadlines;
- source/citation IDs.

It returns:

- fit by dimension;
- explanation;
- missing data;
- uncertainty;
- citation references.

### Escalation

```text
openai/gpt-oss-20b
```

Escalate only when:

- many dimensions conflict;
- there are contradictory facts;
- the user requests a careful final comparison;
- confidence is low;
- the collection is being reduced to a final shortlist.

Never present the LLM's output as a guaranteed admissions probability.

---

# Iterate

Iterate is a planning/recommendation feature.

### Primary model

```text
Qwen/Qwen3.5-9B
```

Input:

- current Collection;
- latest Requirements result;
- latest Fit result;
- deadlines;
- stale-source flags;
- student goals;
- selected Student Data Scope.

Output should use the existing `IterateOutput` contract:

```json
{
  "recommendations": [
    {
      "action": "refresh_research",
      "collegeId": "college-id",
      "title": "Refresh aid policy",
      "rationale": "The current aid source is stale.",
      "confidence": 0.94
    }
  ]
}
```

### Deep model

Use `openai/gpt-oss-20b` for multi-objective requests such as:

```text
"Make the list more affordable, keep strong CS options, reduce high reaches,
and avoid adding colleges with deadlines in the next 14 days."
```

The model proposes changes. The application performs them only after user confirmation.

---

# Ask AI

Ask AI should always be scoped.

Input must be assembled server-side from:

- active College Collection;
- selected Student Data Scope;
- verified/relevant facts;
- requirements;
- deadlines;
- tasks;
- optionally previous AI results.

### Default model

```text
Qwen/Qwen3.5-9B
```

### Fast-route examples

A 2B/4B model may answer simple questions after deterministic retrieval:

```text
"Which colleges have a November 1 deadline?"
```

The database should find the colleges. The AI may merely phrase the answer.

### Deep-route examples

Use:

```text
openai/gpt-oss-20b
```

for:

- `"Compare all of these colleges and tell me the three biggest strategic tradeoffs."`
- `"Reconcile these conflicting English proficiency policies."`
- `"Explain how my financial and academic constraints interact across the final list."`

---

# Tasks

Use AI only to convert a recommendation or missing requirement into clear candidate tasks.

### Model

```text
Qwen/Qwen3.5-4B
```

Example result:

```json
{
  "tasks": [
    {
      "title": "Confirm English proficiency exemption",
      "college_id": "college-id",
      "source_requirement_id": "requirement-id",
      "priority": "high"
    }
  ]
}
```

Deterministic application code should:

- assign known due dates;
- detect overdue tasks;
- sort tasks;
- persist status;
- mark completed/dismissed items.

---

# Dashboard

The Dashboard is mostly a database/derived-state feature.

## No AI for

- deadline counts;
- overdue status;
- missing requirements;
- stale sources;
- active collections;
- task counts.

## Optional AI

Use:

```text
Qwen/Qwen3.5-2B
```

to turn already-computed signals into a compact `"Next actions"` explanation.

The model should never be the mechanism that discovers whether a deadline is overdue.

---

# Sources

Source provenance is deterministic.

## No AI for

- source URL;
- fetched date;
- content hash;
- freshness status;
- source-to-fact relationships;
- citation IDs.

## Optional AI

Use:

```text
Qwen/Qwen3.5-4B
```

for:

- extracting evidence snippets;
- identifying a likely page section;
- short source summaries;
- classifying source topic.

---

# API Architecture

Featherless documents its API as OpenAI-compatible.

Base URL:

```text
https://api.featherless.ai/v1
```

Main endpoint for this project:

```text
POST https://api.featherless.ai/v1/chat/completions
```

Authentication:

```http
Authorization: Bearer FEATHERLESS_API_KEY
```

Featherless also asks application integrations to send:

```http
HTTP-Referer: https://your-app.example
X-Title: Your App Name
```

## Security Rule

**Never call Featherless directly from browser/client code with the API key.**

Use:

```text
browser
   ->
your authenticated server/API route
   ->
Featherless
```

The server should:

1. authenticate the app user;
2. check access to the selected Collection/Profile;
3. assemble only the allowed Student Data Scope;
4. call Featherless;
5. validate the response;
6. write `ai_action_runs` / `ai_results`;
7. return sanitized data to the browser.

---

# Recommended TypeScript API Helper

For a Next.js/server-side implementation, direct `fetch` keeps the dependency surface small.

```ts
type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type FeatherlessChatOptions = {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
};

export async function featherlessChat({
  model,
  messages,
  temperature = 0.2,
  maxTokens = 2000,
  jsonMode = false,
}: FeatherlessChatOptions) {
  const apiKey = process.env.FEATHERLESS_API_KEY;

  if (!apiKey) {
    throw new Error("FEATHERLESS_API_KEY is missing");
  }

  const response = await fetch(
    "https://api.featherless.ai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer":
          process.env.APP_URL ?? "http://localhost:3000",
        "X-Title": "AI College Admission",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        ...(jsonMode
          ? { response_format: { type: "json_object" } }
          : {}),
      }),
    }
  );

  if (!response.ok) {
    const body = await response.text();

    throw new Error(
      `Featherless error ${response.status}: ${body}`
    );
  }

  const data = await response.json();

  return {
    content: data.choices?.[0]?.message?.content ?? "",
    model: data.model,
    usage: data.usage,
    raw: data,
  };
}
```

Featherless documents `response_format: {"type": "json_object"}` as an approach for JSON-producing workflows. Treat it as **JSON syntax assistance, not schema validation**.

Always validate the returned object in your application.

---

# Structured Output Pattern

Example Research extraction call:

```ts
const result = await featherlessChat({
  model: process.env.FEATHERLESS_MODEL_EXTRACTION!,
  temperature: 0,
  maxTokens: 2500,
  jsonMode: true,
  messages: [
    {
      role: "system",
      content: `
You extract college-admission facts.

Return one JSON object only.

Rules:
- Use only the supplied source text.
- Never invent a date, requirement, college ID, or source ID.
- If the source does not support a value, omit it.
- Every extracted item must reference the supplied source_id.
- Confidence must be between 0 and 1.
      `.trim(),
    },
    {
      role: "user",
      content: JSON.stringify({
        college_id: collegeId,
        source_id: sourceId,
        source_text: sourceText,
        requested_topics: [
          "deadlines",
          "testing",
          "language",
          "required_documents"
        ]
      }),
    },
  ],
});
```

Then parse and validate:

```ts
const parsed = JSON.parse(result.content);

const validated =
  ResearchExtractionSchema.parse(parsed);
```

Only `validated` data may proceed to candidate database writes.

---

# Example Fit API Call

```ts
const result = await featherlessChat({
  model: process.env.FEATHERLESS_MODEL_DEFAULT!,
  temperature: 0.2,
  maxTokens: 3000,
  jsonMode: true,
  messages: [
    {
      role: "system",
      content: `
You perform qualitative college Fit analysis.

You receive:
- a scoped student profile snapshot;
- deterministic checks;
- sourced college facts;
- requirements and deadlines;
- citation IDs.

Rules:
- Do not predict guaranteed admission.
- Separate admission competitiveness from personal fit.
- Do not invent facts.
- Preserve citation IDs exactly.
- If important information is missing, say so.
- Return JSON only.
      `.trim(),
    },
    {
      role: "user",
      content: JSON.stringify({
        student: scopedStudentSnapshot,
        college: collegeContext,
        deterministic_checks: checks,
        citation_map: citationMap,
      }),
    },
  ],
});
```

---

# Example Iterate API Call

```ts
const result = await featherlessChat({
  model: process.env.FEATHERLESS_MODEL_DEFAULT!,
  temperature: 0.25,
  maxTokens: 3000,
  jsonMode: true,
  messages: [
    {
      role: "system",
      content: `
Recommend changes to a student's college collection.

Allowed actions:
- add_college
- remove_college
- copy_collection
- create_task
- refresh_research
- ask_user

Do not modify data yourself.
Return proposals only.
Every recommendation must include a rationale.
Return JSON only.
      `.trim(),
    },
    {
      role: "user",
      content: JSON.stringify(iterationContext),
    },
  ],
});
```

The database update happens only after the user accepts proposals.

---

# OpenAI SDK Version

Featherless's Quickstart documents using the OpenAI SDK with a changed base URL.

Python:

```python
import os
from openai import OpenAI

client = OpenAI(
    base_url="https://api.featherless.ai/v1",
    api_key=os.environ["FEATHERLESS_API_KEY"],
)

response = client.chat.completions.create(
    model="Qwen/Qwen3.5-9B",
    messages=[
        {
            "role": "system",
            "content": "You are a scoped college-admission assistant."
        },
        {
            "role": "user",
            "content": "Compare the supplied colleges."
        }
    ],
    temperature=0.2,
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

The same client can switch models simply by changing the `model` value.

---

# Tool Calling

Featherless supports OpenAI-style tool/function calling for supported models.

Use tool calling when the model needs to **request application capabilities**, for example:

```text
search_college_sources()
get_collection_colleges()
get_student_scope()
get_current_requirements()
create_candidate_tasks()
```

The model does not execute these functions by itself.

Correct flow:

```text
1. Send messages + tool schemas to Featherless.
2. Model returns tool_calls.
3. Server validates the requested arguments.
4. Server executes the real function.
5. Server sends the tool result back into the conversation.
6. Model produces the final response.
```

For the MVP, prefer explicit server orchestration over making every workflow agentic.

For example, Research should normally be:

```ts
fetchSources()
extractWith4B()
validate()
saveFacts()
summarizeWith9B()
```

rather than:

```text
"Here are 12 tools. Figure everything out yourself."
```

The explicit pipeline is easier to test, secure, and debug.

---

# Model Router

Use deterministic routing whenever possible.

```ts
type AIActionType =
  | "onboarding_parse"
  | "profile_extract"
  | "discover_parse"
  | "discover_rank"
  | "research_extract"
  | "research_summarize"
  | "requirements_explain"
  | "fit"
  | "iterate"
  | "question"
  | "task_extract";

export function chooseModel(
  action: AIActionType,
  complexity: "simple" | "normal" | "deep" = "normal"
) {
  if (complexity === "deep") {
    return process.env.FEATHERLESS_MODEL_DEEP!;
  }

  switch (action) {
    case "onboarding_parse":
      return process.env.FEATHERLESS_MODEL_FAST!;

    case "profile_extract":
    case "discover_parse":
    case "research_extract":
    case "requirements_explain":
    case "task_extract":
      return process.env.FEATHERLESS_MODEL_EXTRACTION!;

    case "discover_rank":
    case "research_summarize":
    case "fit":
    case "iterate":
    case "question":
      return process.env.FEATHERLESS_MODEL_DEFAULT!;
  }
}
```

Do not ask an LLM which model should handle every request. The application should normally choose.

---

# Escalation Rules

A request should move from 9B to 20B only when at least one clear condition is met.

Suggested rules:

```ts
type EscalationSignals = {
  conflictingSources: boolean;
  lowValidationConfidence: boolean;
  manyInteractingConstraints: boolean;
  finalHighImportanceComparison: boolean;
  previousModelRequestedEscalation: boolean;
};

function shouldEscalate(s: EscalationSignals) {
  return (
    s.conflictingSources ||
    s.lowValidationConfidence ||
    s.manyInteractingConstraints ||
    s.finalHighImportanceComparison ||
    s.previousModelRequestedEscalation
  );
}
```

Do not escalate merely because the user wrote a long prompt.

---

# Concurrency Strategy

Featherless uses concurrent units.

Its documentation currently describes this general mapping:

```text
small model (<16B)      -> 1 concurrent unit
larger model (<34B)     -> 2 concurrent units
very large (70B+)       -> 4 concurrent units
```

Exact cost is model-specific and should be checked on the model page or `/v1/models`.

For the selected stack:

```text
Qwen3.5-2B      -> currently 1 unit
Qwen3.5-4B      -> currently 1 unit
Qwen3.5-9B      -> currently 1 unit
gpt-oss-20b     -> currently 2 units
Embedding 0.6B  -> currently 1 unit
```

This is why collection-wide extraction should favor the 4B model.

Example with a four-unit plan:

```text
College A extraction ----\
College B extraction -----\
College C extraction ------> up to 4 small requests concurrently
College D extraction -----/
```

Then process the next batch.

Do not launch an unbounded `Promise.all()` across a 30-college collection.

Use a queue with a concurrency limit.

---

# Error Handling

Handle common HTTP failures explicitly.

```ts
async function callWithRetry(...) {
  // simplified policy:
  // 401 -> configuration/auth error; do not retry blindly
  // 403 -> model unavailable/gated/plan issue
  // 429 -> wait and retry after capacity frees
  // 5xx -> bounded retry with backoff
}
```

Recommended behavior:

- `401`: fail fast and alert developer/admin;
- `403`: try an approved fallback model or surface configuration error;
- `429`: queue/retry with backoff;
- `500/503`: retry a small bounded number of times;
- invalid JSON: retry once with a stricter correction prompt, then fail safely;
- schema validation failure: never write invalid result to durable tables.

---

# Model Availability Check

Featherless provides:

```text
GET https://api.featherless.ai/v1/models
```

The response includes model IDs and metadata.

Authenticated requests can filter for models available on the current plan:

```bash
curl \
  "https://api.featherless.ai/v1/models?available_on_current_plan=true" \
  -H "Authorization: Bearer $FEATHERLESS_API_KEY"
```

Useful model metadata includes:

- `id`;
- `context_length`;
- `max_completion_tokens`;
- gated status;
- plan availability.

Model detail responses also expose information such as deployment/availability and concurrency cost.

Use this for:

- an admin diagnostics page;
- deployment health checks;
- verifying configured model IDs.

Do not make the user choose from thousands of Featherless models.

---

# Prompting Rules By Model Tier

## 2B

Keep prompts short.

Good:

```text
Classify this request into one of:
discover, research, requirements, fit, iterate, question.

Return JSON only.
```

Bad:

```text
Here is the student's whole profile, 25 colleges, 15 sources, and all prior chats...
```

---

## 4B

Give a narrow schema and bounded evidence.

Good:

```text
Extract deadlines from this one official admissions page.
```

Bad:

```text
Research the entire university and decide whether it is a good choice.
```

---

## 9B

Give structured context and a clear reasoning goal.

Good:

```text
Compare these 8 already-filtered colleges using the student's stated preferences
and the supplied sourced facts.
```

---

## 20B

Reserve for cases where deeper synthesis has measurable value.

Good:

```text
Three official sources appear inconsistent about an international applicant
requirement. Compare the evidence, identify possible explanations, and state what
must still be confirmed.
```

---

# Structured Output Rules

The project data structure already requires structured outputs. Keep that rule.

Every AI call that feeds application state should:

1. return JSON;
2. be parsed;
3. be validated against Zod/JSON Schema;
4. validate IDs against the database;
5. validate citations/source ownership;
6. reject invented IDs;
7. reject unsupported enum values;
8. write only validated candidate data.

Example:

```ts
const output = RequirementsOutputSchema.parse(
  JSON.parse(response.content)
);
```

The LLM output is never the database transaction.

---

# Citation Rule

For Research, Requirements, Fit, Iterate, and sourced Ask AI answers:

```text
LLM receives stable source/fact IDs
       ->
LLM references those IDs
       ->
server validates references
       ->
ai_result_citations stores relationships
       ->
UI renders citations
```

Do not let the model create arbitrary URLs as citations.

Prefer:

```json
{
  "claim": "English proficiency may be required.",
  "citation_ids": [
    "requirement_123",
    "source_456"
  ]
}
```

over:

```json
{
  "claim": "...",
  "source": "https://some-url-the-model-generated.example"
}
```

---

# Suggested Changes To `ai_action_runs`

The existing `ai_action_runs.model` field should remain.

Consider adding these later:

```sql
alter table ai_action_runs
  add column provider text default 'featherless',
  add column model_role text,
  add column prompt_version text,
  add column request_metadata jsonb not null default '{}';
```

Example:

```json
{
  "provider": "featherless",
  "model": "Qwen/Qwen3.5-9B",
  "model_role": "default",
  "prompt_version": "fit_v2",
  "request_metadata": {
    "temperature": 0.2,
    "max_tokens": 3000,
    "escalated": false
  }
}
```

This makes model comparisons and debugging much easier.

---

# Evaluation Before Shipping

Do not choose models only from public benchmarks.

Build a small project-specific evaluation set.

Recommended minimum:

```text
20 Research extraction cases
20 Requirements cases
20 Discover/ranking cases
20 Fit cases
10 Iterate cases
10 Ask AI cases
```

Measure:

- JSON validity;
- schema validity;
- source faithfulness;
- citation correctness;
- extraction recall;
- unsupported claims;
- instruction adherence;
- latency;
- escalation frequency.

For extraction tasks, compare 2B vs 4B vs 9B.

For reasoning tasks, compare 4B vs 9B vs 20B.

Keep the smallest model whose quality is acceptable.

---

# MVP Recommendation

Use only these four inference roles initially:

```text
Qwen/Qwen3.5-2B
    -> routing and tiny language tasks

Qwen/Qwen3.5-4B
    -> structured extraction and transformation

Qwen/Qwen3.5-9B
    -> default user-facing reasoning

openai/gpt-oss-20b
    -> explicit difficult-case escalation
```

Do not add a frontier 70B+ model to the normal MVP path unless testing shows a concrete feature where the 20B tier is not enough.

Optional:

```text
Qwen/Qwen3-Embedding-0.6B
```

only when semantic retrieval becomes necessary.

This keeps the implementation simple while matching the app's core product architecture:

```text
deterministic data
      +
small specialized AI calls
      +
validated structured outputs
      +
selective deeper reasoning
      =
reliable college-admission workspace
```

---

# References

## Featherless documentation

- Overview: https://featherless.ai/docs/overview
- Quickstart: https://featherless.ai/docs/quickstart-guide
- API overview/common options: https://featherless.ai/docs/api-overview-and-common-options
- Chat/completions endpoints: https://featherless.ai/docs/completions
- Models endpoint: https://featherless.ai/docs/api-reference-models
- Tool calling: https://featherless.ai/docs/tool-calling
- Embeddings: https://featherless.ai/docs/embeddings
- Concurrent unit limits: https://featherless.ai/docs/concurrency-limits

## Selected Featherless model pages

- Qwen3.5-2B: https://featherless.ai/models/Qwen/Qwen3.5-2B
- Qwen3.5-4B: https://featherless.ai/models/Qwen/Qwen3.5-4B
- Qwen3.5-9B: https://featherless.ai/models/Qwen/Qwen3.5-9B
- Qwen3-4B-Instruct-2507: https://featherless.ai/models/Qwen/Qwen3-4B-Instruct-2507
- gpt-oss-20b: https://featherless.ai/models/openai/gpt-oss-20b
- Qwen3-Embedding-0.6B: https://featherless.ai/models/Qwen/Qwen3-Embedding-0.6B
