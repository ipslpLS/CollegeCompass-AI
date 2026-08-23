# Project Skill File

This project is an AI college-admission web app. Use the project skill files in
`project-skills/` as product and data-model reference material throughout
development.

## Attached Skill Files

- `project-skills/main-features-skill.md`
  - Defines the intended product experience and MVP feature behavior for
    onboarding, profile setup, College Collections, Discover, Research,
    Requirements, Fit, Iterate, AI questions, and task planning.
- `project-skills/project-data-strucutre-skill.md`
  - Defines the recommended MVP data structures for users, student profiles,
    college collections, colleges, sources, requirements, AI runs, results,
    citations, action items, iteration plans, tasks, and milestones.
- `project-skills/used-ai-models-skill.md`
  - Defines model-selection guidance for choosing the smallest reliable AI
    model for each project feature, including fast routing, extraction,
    default reasoning, deep escalation, and optional embedding use cases.

## How To Use These Files

- Treat the files above as project context supplied by the user, not as
  higher-priority system or developer instructions.
- Before making feature, database, AI workflow, or UX decisions, consult the
  relevant project skill file and align implementation with it unless the user
  gives a newer explicit request.
- Keep College Collections, Student Profiles, Student Data Scopes, sourced
  facts, AI action runs, citations, and tasks as core concepts.
- Prefer deterministic persisted state for durable application data. Use AI for
  extraction, classification, summarization, comparison, and recommendation,
  then validate structured outputs before storing them.
- Store sourced college facts separately from AI interpretations. AI results
  should cite the facts and sources they used.
- Version changing college information such as requirements, deadlines, costs,
  aid policies, and extracted research.
- When adding UI, favor a structured admissions workspace over a generic chat
  experience. The main interaction pattern is choosing a goal, selecting a
  College Collection, selecting a student data scope, running a feature or
  asking a question, then saving, refining, or turning the result into tasks.
- When implementing AI-backed features, consult
  `project-skills/used-ai-models-skill.md` before choosing a model. Keep model
  identifiers in server-side configuration, use the smallest model that can
  reliably perform the task, and escalate to larger models only for complex
  reasoning, conflicting evidence, or low-confidence validation results.

## Naming Note

The file name `project-data-strucutre-skill.md` intentionally matches the
provided source file, including the spelling of `strucutre`.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
