# Project Data Structure Skill

Data structures for the AI college-admission web app's Discover, Research, Requirements, Fit, and Iterate features.

This document is intentionally MVP-sized. The goal is to make the first implementation simple, durable, and extensible without letting AI responses become the app's source of truth.

## Design Principles

1. Keep deterministic state in the database.
   - Users, student profile data, colleges, college collections, sources, requirements, tasks, and saved AI outputs should be persisted as normal application data.
   - AI should classify, extract, summarize, compare, and recommend. It should not be the durable state layer.

2. Treat College Collections as first-class user objects.
   - A collection is a reusable, session-persistent group of colleges.
   - Every AI action should be scoped by a selected `college_collection_id` and a selected `student_profile_scope`.

3. Store sourced facts separately from AI interpretations.
   - A deadline, tuition amount, requirement, or policy should point to a source.
   - AI-generated fit notes, summaries, and recommendations should point back to the facts and sources they used.

4. Prefer relational tables for core entities.
   - Use columns and join tables for fields that will be filtered, sorted, permissioned, or joined.
   - Use `jsonb` only for flexible details, raw extraction payloads, or provider-specific metadata. PostgreSQL supports GIN indexes for `jsonb` when containment/key queries become necessary.

5. Version information that changes.
   - Requirements, deadlines, essays, costs, aid policies, and extracted research should have `effective_cycle`, `source_fetched_at`, `verified_at`, and `stale_after`.
   - Do not silently overwrite important college facts. Either append new versions or keep an audit trail.

6. Use structured AI outputs.
   - AI extraction and reasoning should return strict JSON objects that match application schemas, then be validated before writing to the database.
   - The app should store model outputs as snapshots, not automatically trusted facts.

## Recommended MVP Entities

### Entity Map

```text
User
  -> StudentProfile
      -> StudentProfileSnapshot
      -> StudentDataScope

User
  -> CollegeCollection
      -> CollegeCollectionItem
          -> College

College
  -> Program
  -> CollegeSource
  -> CollegeFact
  -> Requirement
  -> Deadline
  -> CostAidFact

AIActionRun
  -> selected CollegeCollection
  -> selected StudentDataScope
  -> AIResult
      -> AIResultCitation
      -> ActionItem

IterationPlan
  -> Task
  -> Milestone
```

## Core Schemas

The examples are SQL-like and TypeScript-friendly. Field names use snake_case for database tables and can be mapped to camelCase in the app.

### users

Keep this thin. Authentication can be handled by an external auth provider.

```sql
create table users (
  id uuid primary key,
  email text unique not null,
  created_at timestamptz not null default now()
);
```

### student_profiles

One active profile per user for MVP. Later, support multiple applicants under one parent or counselor account.

```sql
create table student_profiles (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  display_name text,
  graduation_year int,
  country_of_residence text,
  citizenships text[] not null default '{}',
  curriculum text,
  intended_degree_level text not null default 'undergraduate',
  intended_majors text[] not null default '{}',
  preferred_countries text[] not null default '{}',
  languages text[] not null default '{}',
  profile_data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id)
);

create index student_profiles_user_idx on student_profiles(user_id);
create index student_profiles_graduation_year_idx on student_profiles(graduation_year);
```

`profile_data` can hold MVP fields that are not yet worth normalizing, such as activities, awards, test dates, budget preferences, or essay themes. Normalize later when a field becomes filterable or central to workflows.

### student_profile_snapshots

AI runs should reference a snapshot so results remain explainable even after the student edits their profile.

```sql
create table student_profile_snapshots (
  id uuid primary key,
  student_profile_id uuid not null references student_profiles(id) on delete cascade,
  snapshot_data jsonb not null,
  created_at timestamptz not null default now(),
  reason text
);

create index student_profile_snapshots_profile_idx
  on student_profile_snapshots(student_profile_id, created_at desc);
```

### student_data_scopes

A reusable scope tells the AI which student data it may use for an action.

```sql
create table student_data_scopes (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  included_sections text[] not null,
  excluded_sections text[] not null default '{}',
  redactions jsonb not null default '{}',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index student_data_scopes_default_one_idx
  on student_data_scopes(user_id)
  where is_default;
```

Example `included_sections`:

```ts
type StudentProfileSection =
  | "identity"
  | "academics"
  | "tests"
  | "activities"
  | "awards"
  | "preferences"
  | "financial"
  | "essays";
```

### colleges

The canonical college record should be stable and deduplicated.

```sql
create table colleges (
  id uuid primary key,
  name text not null,
  country text not null,
  state_region text,
  city text,
  website_url text,
  normalized_name text not null,
  external_ids jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(normalized_name, country)
);

create index colleges_country_idx on colleges(country);
create index colleges_name_search_idx on colleges using gin(to_tsvector('simple', name));
```

### programs

Useful for Discover and Fit when students search by intended major.

```sql
create table programs (
  id uuid primary key,
  college_id uuid not null references colleges(id) on delete cascade,
  name text not null,
  degree_level text not null default 'undergraduate',
  department text,
  tags text[] not null default '{}',
  source_id uuid,
  created_at timestamptz not null default now(),
  unique(college_id, name, degree_level)
);

create index programs_college_idx on programs(college_id);
create index programs_tags_idx on programs using gin(tags);
```

### college_collections

This is the user-facing "college database" concept. Suggested UI names: College Collection, College Set, or College List.

```sql
create table college_collections (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  description text,
  creation_method text not null check (
    creation_method in ('manual', 'filter', 'ai_search', 'copied', 'import')
  ),
  filters_used jsonb not null default '{}',
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, name)
);

create index college_collections_user_idx
  on college_collections(user_id, is_archived, updated_at desc);
```

### college_collection_items

Use a join table so the same college can appear in many collections.

```sql
create table college_collection_items (
  collection_id uuid not null references college_collections(id) on delete cascade,
  college_id uuid not null references colleges(id) on delete cascade,
  added_by text not null default 'user',
  reason text,
  tags text[] not null default '{}',
  position int,
  added_at timestamptz not null default now(),
  primary key(collection_id, college_id)
);

create index collection_items_college_idx on college_collection_items(college_id);
create index collection_items_tags_idx on college_collection_items using gin(tags);
```

### college_sources

Every extracted fact should point to a source record.

```sql
create table college_sources (
  id uuid primary key,
  college_id uuid references colleges(id) on delete cascade,
  source_type text not null check (
    source_type in ('official_page', 'pdf', 'dataset', 'user_upload', 'manual_note', 'third_party')
  ),
  title text,
  url text,
  publisher text,
  retrieved_at timestamptz not null default now(),
  published_at date,
  content_hash text,
  raw_text text,
  metadata jsonb not null default '{}',
  unique(url, content_hash)
);

create index college_sources_college_idx on college_sources(college_id, retrieved_at desc);
create index college_sources_url_idx on college_sources(url);
```

MVP note: storing `raw_text` is convenient, but large scraped pages or PDFs may move to object storage later. Keep `content_hash` either way.

### college_facts

Generic fact table for sourced research. Use this before creating many specialized tables.

```sql
create table college_facts (
  id uuid primary key,
  college_id uuid not null references colleges(id) on delete cascade,
  source_id uuid not null references college_sources(id),
  fact_type text not null,
  fact_key text not null,
  value_text text,
  value_number numeric,
  value_date date,
  value_json jsonb not null default '{}',
  confidence numeric check (confidence >= 0 and confidence <= 1),
  effective_cycle text,
  verified_at timestamptz,
  stale_after timestamptz,
  superseded_by uuid references college_facts(id),
  created_at timestamptz not null default now()
);

create index college_facts_lookup_idx
  on college_facts(college_id, fact_type, fact_key, effective_cycle);

create index college_facts_staleness_idx
  on college_facts(stale_after)
  where superseded_by is null;
```

Example `fact_type` values:

```ts
type CollegeFactType =
  | "admissions_policy"
  | "cost"
  | "financial_aid"
  | "testing"
  | "language_requirement"
  | "student_life"
  | "program"
  | "essay"
  | "deadline";
```

### requirements

Create a specialized table for requirements because Requirements and Fit depend heavily on querying them.

```sql
create table requirements (
  id uuid primary key,
  college_id uuid not null references colleges(id) on delete cascade,
  program_id uuid references programs(id) on delete set null,
  source_id uuid not null references college_sources(id),
  requirement_type text not null check (
    requirement_type in (
      'academic',
      'test',
      'language',
      'document',
      'essay',
      'portfolio',
      'financial',
      'visa',
      'other'
    )
  ),
  title text not null,
  description text not null,
  applies_to jsonb not null default '{}',
  is_required boolean not null default true,
  effective_cycle text,
  verified_at timestamptz,
  stale_after timestamptz,
  superseded_by uuid references requirements(id),
  created_at timestamptz not null default now()
);

create index requirements_college_type_idx
  on requirements(college_id, requirement_type, effective_cycle)
  where superseded_by is null;

create index requirements_applies_to_idx
  on requirements using gin(applies_to);
```

Example `applies_to`:

```json
{
  "citizenship": ["international"],
  "curriculum": ["IB", "Romanian Baccalaureate"],
  "degree_level": "undergraduate",
  "program_tags": ["computer_science"]
}
```

### deadlines

Deadlines deserve a separate table because the app will sort, notify, and track them.

```sql
create table deadlines (
  id uuid primary key,
  college_id uuid not null references colleges(id) on delete cascade,
  program_id uuid references programs(id) on delete set null,
  source_id uuid not null references college_sources(id),
  deadline_type text not null,
  application_round text,
  due_date date not null,
  timezone text,
  effective_cycle text not null,
  notes text,
  verified_at timestamptz,
  stale_after timestamptz,
  superseded_by uuid references deadlines(id),
  created_at timestamptz not null default now()
);

create index deadlines_due_idx
  on deadlines(due_date, effective_cycle)
  where superseded_by is null;

create index deadlines_college_idx
  on deadlines(college_id, effective_cycle)
  where superseded_by is null;
```

### ai_action_runs

Every AI action should be reproducible enough to understand what was asked, what data was selected, and what model/tool path was used.

```sql
create table ai_action_runs (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  action_type text not null check (
    action_type in ('discover', 'research', 'requirements', 'fit', 'iterate', 'question')
  ),
  college_collection_id uuid references college_collections(id) on delete set null,
  student_profile_snapshot_id uuid references student_profile_snapshots(id) on delete set null,
  student_data_scope_id uuid references student_data_scopes(id) on delete set null,
  user_prompt text,
  input_summary jsonb not null default '{}',
  model text,
  status text not null default 'queued' check (
    status in ('queued', 'running', 'completed', 'failed', 'cancelled')
  ),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index ai_action_runs_user_idx
  on ai_action_runs(user_id, created_at desc);

create index ai_action_runs_collection_idx
  on ai_action_runs(college_collection_id, created_at desc);
```

### ai_results

Store structured outputs from AI. Do not store only Markdown if the UI needs cards, tasks, citations, or comparisons.

```sql
create table ai_results (
  id uuid primary key,
  ai_action_run_id uuid not null references ai_action_runs(id) on delete cascade,
  result_type text not null,
  title text,
  summary text,
  result_json jsonb not null,
  confidence numeric check (confidence >= 0 and confidence <= 1),
  created_at timestamptz not null default now()
);

create index ai_results_run_idx on ai_results(ai_action_run_id);
create index ai_results_type_idx on ai_results(result_type);
```

### ai_result_citations

Citations connect AI output to sourced college data.

```sql
create table ai_result_citations (
  id uuid primary key,
  ai_result_id uuid not null references ai_results(id) on delete cascade,
  source_id uuid references college_sources(id),
  college_fact_id uuid references college_facts(id),
  requirement_id uuid references requirements(id),
  deadline_id uuid references deadlines(id),
  quote text,
  location text,
  relevance text,
  created_at timestamptz not null default now()
);

create index ai_result_citations_result_idx on ai_result_citations(ai_result_id);
create index ai_result_citations_source_idx on ai_result_citations(source_id);
```

### action_items

Use this for Requirements and Iterate outputs that become user-manageable tasks.

```sql
create table action_items (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  college_id uuid references colleges(id) on delete cascade,
  ai_result_id uuid references ai_results(id) on delete set null,
  title text not null,
  description text,
  status text not null default 'todo' check (
    status in ('todo', 'in_progress', 'done', 'blocked', 'dismissed')
  ),
  priority text not null default 'medium' check (
    priority in ('low', 'medium', 'high')
  ),
  due_date date,
  source_requirement_id uuid references requirements(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index action_items_user_status_idx
  on action_items(user_id, status, due_date);

create index action_items_college_idx on action_items(college_id);
```

## TypeScript Shapes

Use these as application-layer contracts. For AI output, define stricter Zod/JSON Schema validators from these shapes.

```ts
type ID = string;

type CollegeCollection = {
  id: ID;
  userId: ID;
  name: string;
  description?: string;
  creationMethod: "manual" | "filter" | "ai_search" | "copied" | "import";
  filtersUsed: Record<string, unknown>;
  isArchived: boolean;
  collegeCount?: number; // derived
  lastUsedAt?: string; // stored only if needed for UX sorting
};

type CollegeCollectionItem = {
  collectionId: ID;
  collegeId: ID;
  addedBy: "user" | "filter" | "ai" | "import";
  reason?: string;
  tags: string[];
  position?: number;
};

type Requirement = {
  id: ID;
  collegeId: ID;
  programId?: ID;
  sourceId: ID;
  requirementType:
    | "academic"
    | "test"
    | "language"
    | "document"
    | "essay"
    | "portfolio"
    | "financial"
    | "visa"
    | "other";
  title: string;
  description: string;
  appliesTo: Record<string, unknown>;
  isRequired: boolean;
  effectiveCycle?: string;
  verifiedAt?: string;
  staleAfter?: string;
};

type AIActionRun = {
  id: ID;
  actionType: "discover" | "research" | "requirements" | "fit" | "iterate" | "question";
  collegeCollectionId?: ID;
  studentProfileSnapshotId?: ID;
  studentDataScopeId?: ID;
  userPrompt?: string;
  inputSummary: Record<string, unknown>;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
};

type FitResult = {
  collegeId: ID;
  overallFit: "unlikely" | "reach" | "target" | "likely" | "unknown";
  academicFit?: "below" | "near" | "above" | "unknown";
  financialFit?: "poor" | "possible" | "strong" | "unknown";
  requirementGaps: Array<{
    requirementId?: ID;
    title: string;
    status: "met" | "missing" | "unclear" | "not_applicable";
    evidenceIds: ID[];
  }>;
  reasoningSummary: string;
  citationIds: ID[];
};
```

## Derived vs Stored Fields

### Store

- User-created collection name, description, filters used, and collection membership.
- Raw and extracted source records.
- Requirements, deadlines, facts, and their source provenance.
- Student profile snapshots used by AI runs.
- AI action runs, structured AI results, citations, and accepted action items.
- `verified_at`, `stale_after`, `effective_cycle`, and `superseded_by` for facts that change.

### Derive

- `college_count` for a collection.
- Missing requirement count for a student and collection.
- Days until deadline.
- Fit score labels if they can be recomputed from current facts.
- "Needs refresh" status from `stale_after < now()` or changed source hash.
- Display labels such as "Current Application List: 8 colleges".

### Optionally Cache

Cache expensive derived values only when they affect UX speed:

- Collection-level fit summary.
- Research completeness score per college.
- Requirement readiness percentage.
- Last AI summary shown on a college card.

If cached, store `computed_at`, `input_hash`, and the source snapshot identifiers used.

## Versioning and Staleness Strategy

Use three lightweight mechanisms:

1. Source versioning
   - Store `college_sources.content_hash`.
   - When the same URL is fetched again, compare hashes.
   - If the hash changes, create a new source record or update `retrieved_at` and create new extracted fact versions.

2. Fact versioning
   - For `requirements`, `deadlines`, and `college_facts`, do not overwrite important values in place.
   - Insert a new row and set the previous row's `superseded_by`.
   - Keep `effective_cycle` such as `2026-2027` for admissions-cycle-specific data.

3. Staleness windows
   - Deadlines: stale after the application cycle ends or after 30-90 days if no cycle is known.
   - Requirements: stale after 90-180 days unless verified from an official page.
   - Costs and aid: stale after 90 days or when a new academic year starts.
   - General research summaries: stale after 180 days.

A row is current when:

```sql
superseded_by is null
and (stale_after is null or stale_after >= now())
```

Do not delete stale data immediately. Use it to explain what changed and to avoid losing historical context.

## Source Provenance

Every UI claim that affects an application decision should be traceable.

Minimum provenance fields:

```ts
type Provenance = {
  sourceId: ID;
  url?: string;
  title?: string;
  publisher?: string;
  retrievedAt: string;
  contentHash?: string;
  quote?: string;
  location?: string; // page number, heading, CSS selector, or text offset
};
```

Rules:

- Prefer official college pages over third-party summaries.
- Keep user-uploaded files distinct from official sources.
- Use short quotes or text locations for auditability.
- Let AI cite `source_id`, `requirement_id`, `deadline_id`, or `college_fact_id`, not just raw URLs.
- If AI produces an unsourced claim, mark it as `unsupported` and avoid writing it as a college fact.

## Feature Read/Write Behavior

### Discover

Purpose: Help the student find colleges and create reusable collections.

Reads:

- `student_profiles`
- selected `student_data_scopes`
- existing `colleges`, `programs`, `college_facts`
- optional existing `college_collections`

Writes:

- `college_collections`
- `college_collection_items`
- `ai_action_runs`
- `ai_results`
- optional `college_facts` only when facts are sourced and validated

Flow:

```text
student preferences + filters
  -> deterministic database filter
  -> AI ranking/explanation
  -> user saves result as College Collection
```

Important boundary:

- Filtering by country, degree level, major tags, cost range, or deadline should be deterministic.
- AI can explain tradeoffs and suggest additions, but should not be the only mechanism deciding which records match a simple filter.

### Research

Purpose: Collect, summarize, and source information about colleges in a selected collection.

Reads:

- `college_collections`
- `college_collection_items`
- `colleges`
- `college_sources`
- existing `college_facts`

Writes:

- `college_sources`
- `college_facts`
- `programs`
- `deadlines`
- `requirements`
- `ai_action_runs`
- `ai_results`
- `ai_result_citations`

Flow:

```text
selected College Collection
  -> fetch or import sources
  -> extract structured facts
  -> validate against schema
  -> store sourced facts
  -> generate cited research summary
```

MVP extraction targets:

- application deadlines
- required documents
- testing and language policy
- international applicant policy
- cost and financial aid notes
- program availability

### Requirements

Purpose: Show what each college requires from this specific student.

Reads:

- `requirements`
- `deadlines`
- `student_profile_snapshots`
- `student_data_scopes`
- selected `college_collections`

Writes:

- `ai_action_runs`
- `ai_results`
- `ai_result_citations`
- `action_items`

Flow:

```text
selected College Collection
  + selected Student Data Scope
  + current requirements/deadlines
  -> deterministic applicability filter
  -> AI explanation for ambiguous requirements
  -> checklist/action items
```

Important boundary:

- Applicability rules like country, degree level, program, deadline date, and required/optional status should be deterministic.
- AI should handle ambiguity, explanations, and "needs confirmation" cases.

### Fit

Purpose: Estimate college fit and identify gaps.

Reads:

- `student_profile_snapshots`
- selected `student_data_scopes`
- selected `college_collections`
- `requirements`
- `deadlines`
- `college_facts`
- past `ai_results` if used as context

Writes:

- `ai_action_runs`
- `ai_results`
- `ai_result_citations`
- optional cached fit summary

Flow:

```text
selected Student Data Scope
  + selected College Collection
  + sourced college facts
  -> deterministic checks
  -> AI qualitative fit analysis
  -> cited fit result per college
```

Suggested fit dimensions:

- academic fit
- requirement readiness
- financial fit
- program fit
- location/preference fit
- timeline risk

Do not store a single permanent "fit score" as truth. Fit depends on the student's latest data, selected scope, and current college facts.

### Iterate

Purpose: Help the student improve the list and application plan over time.

Reads:

- `college_collections`
- `ai_results`
- `action_items`
- `requirements`
- `deadlines`
- staleness signals

Writes:

- updated `college_collection_items`
- copied/refined `college_collections`
- `action_items`
- `ai_action_runs`
- `ai_results`

Flow:

```text
current collection + fit/requirements results
  -> identify gaps, stale data, missing colleges, risky deadlines
  -> suggest changes
  -> user accepts edits
  -> write deterministic collection/task updates
```

Examples:

- "Create a safer version of this list."
- "Remove colleges with unaffordable aid policies."
- "Add 5 Netherlands CS programs with English instruction."
- "Turn missing requirements into a task plan."

## Minimal MVP Implementation Order

1. `users`, `student_profiles`, `student_data_scopes`
2. `colleges`, `programs`
3. `college_collections`, `college_collection_items`
4. `college_sources`, `college_facts`
5. `requirements`, `deadlines`
6. `student_profile_snapshots`, `ai_action_runs`, `ai_results`, `ai_result_citations`
7. `action_items`

This order lets Discover work first, then Research, then Requirements/Fit, then Iterate.

## Indexes and Constraints Checklist

Add these from the beginning:

- `unique(user_id, name)` on `college_collections`
- primary key `(collection_id, college_id)` on `college_collection_items`
- `unique(normalized_name, country)` on `colleges`
- lookup index on `(college_id, fact_type, fact_key, effective_cycle)` for `college_facts`
- lookup index on `(college_id, requirement_type, effective_cycle)` for current requirements
- due-date index on `deadlines(due_date, effective_cycle)`
- user/date indexes on `ai_action_runs` and `action_items`
- GIN indexes for arrays or `jsonb` only when they are actually queried

If using Supabase or another browser-accessible Postgres setup, enable row-level security on user-owned tables and index policy columns such as `user_id`.

## AI Output Contracts

Use strict structured outputs for these actions:

```ts
type DiscoverOutput = {
  suggestedCollections: Array<{
    name: string;
    description: string;
    collegeIds: string[];
    rationale: string;
  }>;
};

type ResearchExtractionOutput = {
  collegeId: string;
  extractedFacts: Array<{
    factType: string;
    factKey: string;
    valueText?: string;
    valueNumber?: number;
    valueDate?: string;
    sourceId: string;
    confidence: number;
  }>;
  requirements: Array<Omit<Requirement, "id">>;
  deadlines: Array<{
    collegeId: string;
    deadlineType: string;
    applicationRound?: string;
    dueDate: string;
    effectiveCycle: string;
    sourceId: string;
  }>;
};

type RequirementsOutput = {
  collegeId: string;
  applicableRequirements: Array<{
    requirementId: string;
    status: "met" | "missing" | "unclear" | "not_applicable";
    explanation: string;
    citationIds: string[];
    createsActionItem: boolean;
  }>;
};

type IterateOutput = {
  recommendations: Array<{
    action:
      | "add_college"
      | "remove_college"
      | "copy_collection"
      | "create_task"
      | "refresh_research"
      | "ask_user";
    collegeId?: string;
    title: string;
    rationale: string;
    confidence: number;
  }>;
};
```

Validation rule:

- AI output may create candidate records.
- The app validates IDs, source references, enum values, and permissions before writing.
- User confirmation is required before destructive collection edits.

## Security and Privacy Notes

- Keep user-owned data keyed by `user_id`.
- Student profile scopes should control what the AI can see for each action.
- Do not send financial, identity, essay, or school details to an AI action unless selected by scope.
- Keep source text and AI outputs separate from private student data where possible.
- Add row-level security policies if the database is directly accessed from the client.

## References

- PostgreSQL documentation: generated columns distinguish stored data from database-computed values and help decide what should be derived rather than manually stored: https://www.postgresql.org/docs/current/ddl-generated-columns.html
- PostgreSQL documentation: `jsonb` and GIN indexes support flexible metadata while keeping core queryable data relational: https://www.postgresql.org/docs/current/datatype-json.html
- Prisma documentation: schema models, primary keys, relations, indexes, and constraint mapping provide a practical TypeScript-friendly data modeling path: https://docs.prisma.io/
- Supabase documentation: row-level security is recommended for browser-accessible Postgres tables, with indexes on policy columns such as `user_id`: https://supabase.com/docs/guides/database/postgres/row-level-security
- OpenAI Structured Outputs: AI extraction should use strict schemas and validated structured responses before being written into durable app state: https://openai.com/index/introducing-structured-outputs-in-the-api/
