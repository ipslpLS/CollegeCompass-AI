# Main Features Skill

How students interact with the AI college-admission web app to solve real admission goals.

This document describes the product experience for the main MVP features: onboarding, profile setup, College Collections, Discover, Research, Requirements, Fit, Iterate, AI questions, and task planning. It complements `project-data-strucutre-skill.md`, which defines the underlying data structures.

## Product Idea

The app helps a student move from uncertainty to an actionable college application plan.

The user should not feel like they are chatting with a generic AI. They should feel like they are working inside a structured admission workspace where the AI can:

- use selected student information;
- work inside a selected College Collection;
- cite sources;
- remember useful results across sessions;
- turn research into checklists and next actions;
- explain uncertainty instead of pretending everything is certain.

The core interaction pattern is:

```text
Choose goal
  -> choose College Collection
  -> choose student data scope
  -> run feature or ask question
  -> review sourced result
  -> save, refine, or turn into tasks
```

## Core User Objects

### Student Profile

The student's reusable personal admission context.

The profile may include:

- identity basics, such as country of residence, citizenship, and graduation year;
- academic background, such as curriculum, grades, subjects, tests, and predicted grades;
- intended majors and degree level;
- preferences, such as countries, budget, location, size, selectivity, and language;
- activities, awards, essays, and application constraints.

User interaction:

- The student fills this gradually, not all at once.
- The app shows profile completeness by feature, not as one giant percentage.
- The student can choose what parts of the profile the AI may use for each action.

Example:

```text
For this Fit analysis, use:
[x] Academics
[x] Tests
[x] Preferences
[ ] Financial information
[ ] Essays
```

### Student Data Scope

A reusable privacy and relevance filter for AI actions.

Example scopes:

- `Basic profile`: identity, graduation year, intended majors, preferred countries.
- `Academic fit`: academics, tests, curriculum, intended majors.
- `Financial fit`: preferences, budget, financial-aid needs.
- `Essay help`: activities, awards, essay notes.
- `Full application profile`: all selected student profile sections.

Why this matters:

- The student stays in control of private data.
- AI tasks get cleaner context.
- Results are easier to explain because each AI run records what data it used.

### College Collection

The user's reusable "college database" across sessions.

Suggested UI label: `College Collection`.

A College Collection is a saved group of colleges that the user can reuse in different features.

Examples:

- `US CS Reach Schools`
- `Affordable Europe`
- `Financial Aid for International Students`
- `Current Application List`
- `Netherlands English-Taught Programs`

User interaction:

- Create a collection manually.
- Create one from filters.
- Create one from AI Discover results.
- Copy an existing collection and modify it.
- Archive collections that are no longer active.
- Choose a collection before asking the AI to research, compare, evaluate fit, or make tasks.

The collection is the anchor that prevents the app from becoming a loose chat history.

## Main Navigation

Recommended MVP navigation:

```text
Dashboard
Discover
Collections
Research
Requirements
Fit
Tasks
Profile
Sources
```

For a simpler first version:

```text
Dashboard
Collections
Profile
Tasks
```

Inside each collection, expose the core actions:

```text
Open Collection
  -> Research
  -> Requirements
  -> Fit
  -> Iterate
  -> Ask AI
```

This keeps the product calmer. The user starts from the list of colleges they care about, then chooses what to do with that list.

## Dashboard

### Goal

Help the student quickly understand what needs attention next.

### What The User Sees

The dashboard should show:

- active College Collections;
- upcoming deadlines;
- incomplete requirements;
- stale research that needs refreshing;
- recent AI results;
- recommended next actions.

Example dashboard sections:

```text
Current Application List
8 colleges
3 urgent deadlines
12 missing requirements
2 colleges need refreshed research

Next Actions
- Confirm TOEFL requirement for TU Delft
- Finish activities section before running Fit again
- Review early action deadline for Georgia Tech
```

### Main Actions

- Continue working on a collection.
- Create a new collection.
- Refresh stale college research.
- Open task checklist.
- Ask a question using a selected collection.

### Data Behavior

Reads:

- College Collections;
- deadlines;
- requirements;
- action items;
- AI results;
- staleness metadata.

Writes:

- usually none, except when the user dismisses recommendations or marks tasks complete.

## Onboarding

### Goal

Get the minimum useful context without making the student fill out a long form before seeing value.

### Recommended MVP Onboarding Steps

1. Basic student context
   - graduation year;
   - country of residence;
   - citizenship;
   - curriculum;
   - intended degree level;
   - intended majors;
   - preferred countries.

2. First goal
   - "Find colleges";
   - "Research colleges I already know";
   - "Check requirements";
   - "Compare fit";
   - "Make an application plan".

3. First College Collection
   - create from search;
   - create from filters;
   - manually add colleges;
   - import a list.

4. First AI action
   - run Discover, Research, Requirements, or Fit depending on the selected goal.

### Good Onboarding Rule

Ask for the least data needed for the student's first goal.

Examples:

- Discover needs preferences and intended majors.
- Requirements needs citizenship, curriculum, degree level, and target colleges.
- Fit needs academics and preferences.
- Financial fit needs budget and aid needs.

## Collections

### Goal

Let users create and manage reusable college groups.

### Main User Flows

#### Create Collection Manually

```text
Collections
  -> New Collection
  -> Name it
  -> Search colleges
  -> Add colleges
  -> Save
```

Best for:

- students who already have a list;
- counselors building lists for students;
- testing the app quickly.

#### Create Collection From Filters

```text
Discover
  -> Choose filters
  -> View matching colleges
  -> Adjust filters
  -> Save as Collection
```

Filters can include:

- country;
- major/program;
- degree level;
- language of instruction;
- estimated cost;
- financial-aid availability;
- application deadline range;
- standardized testing policy;
- selectivity;
- campus size or city type.

#### Create Collection From AI Suggestions

```text
Discover
  -> Describe goal
  -> AI suggests colleges
  -> User reviews reasons and sources
  -> User selects colleges
  -> Save as Collection
```

Example prompt:

```text
Find computer science programs in Europe taught in English, with strong career outcomes and reasonable tuition for an international student.
```

#### Copy Collection

```text
Open Collection
  -> Copy
  -> Rename
  -> Modify filters or colleges
```

Examples:

- copy `US CS Longlist` into `US CS Final List`;
- copy `Reach Schools` into `Balanced List`;
- copy `Affordable Europe` and remove expensive options.

### Collection Detail Page

A collection page should show:

- college list;
- tags and notes;
- research status per college;
- requirement completeness;
- deadline risk;
- fit summary;
- actions: Research, Requirements, Fit, Iterate, Ask AI.

Suggested table columns:

```text
College | Country | Program Match | Research Status | Requirements | Deadline | Fit | Notes
```

### Data Behavior

Reads:

- `college_collections`;
- `college_collection_items`;
- `colleges`;
- derived research/fit/requirement status.

Writes:

- creates, edits, archives, and copies collections;
- adds or removes collection items;
- stores filters used for reproducibility.

## Discover

### Goal

Help the student find colleges that match a goal and save them into a reusable College Collection.

### User Entry Points

- Dashboard: `Find colleges`.
- Collections: `Add colleges`.
- Empty state: `Create your first collection`.
- AI command bar: "Find colleges like..."

### Main Interaction

```text
Student chooses Discover
  -> selects or confirms student data scope
  -> enters filters or natural-language goal
  -> app runs deterministic filters
  -> AI explains and ranks results
  -> student saves selected colleges into a Collection
```

### MVP Discover Modes

#### Filter Mode

Best for exact constraints.

Examples:

- country is Netherlands;
- degree level is undergraduate;
- language is English;
- major includes computer science;
- tuition under a selected amount.

#### AI Guided Mode

Best for fuzzy preferences.

Examples:

- "good for entrepreneurship";
- "strong AI research";
- "international-friendly";
- "not too isolated";
- "good safety school options".

The app should combine both:

```text
Filters narrow the search.
AI explains, ranks, and suggests.
```

### What Results Should Show

Each suggested college should include:

- college name and location;
- matching program or reason;
- key fit signals;
- estimated risk or uncertainty;
- source status;
- button to add to current collection;
- button to save selected colleges as a new collection.

### Example User Goals

```text
I want a longlist of English-taught computer science programs in Europe.
```

```text
I want US colleges that may offer strong financial aid to international students.
```

```text
I want a balanced list with reach, target, and likely options.
```

### Data Behavior

Reads:

- Student Profile;
- selected Student Data Scope;
- colleges;
- programs;
- sourced college facts;
- existing collections.

Writes:

- AI action run;
- structured Discover result;
- optional new College Collection;
- selected College Collection Items.

### MVP Guardrails

- Do not pretend suggestions are final admission chances.
- Mark weakly sourced suggestions as "needs research".
- Let users save only the colleges they choose.
- Keep deterministic filters visible so users can understand why colleges appeared.

## Research

### Goal

Turn a College Collection into a sourced knowledge base.

### User Entry Points

- Open Collection: `Research this collection`.
- College page: `Research this college`.
- Dashboard: `Refresh stale research`.
- AI command: "Research deadlines for this collection."

### Main Interaction

```text
User selects College Collection
  -> chooses research topics
  -> app gathers or imports sources
  -> AI extracts structured facts
  -> app validates and stores sourced facts
  -> user reviews research summary with citations
```

### Research Topics

MVP topics:

- application deadlines;
- required documents;
- testing policy;
- English language requirements;
- international applicant rules;
- tuition and financial aid;
- program availability;
- essay prompts.

Later topics:

- scholarships;
- housing;
- career outcomes;
- campus culture;
- visa process;
- honors programs;
- transfer rules.

### Research Status

Each college should have a visible status:

```text
Not researched
Researching
Complete
Needs review
Stale
Source changed
```

### Source Review

A result should show citations and provenance:

- source title;
- official or third-party label;
- retrieved date;
- short quoted evidence or location;
- freshness status.

### Example User Goals

```text
Research all application deadlines for my Current Application List.
```

```text
Find testing and English language requirements for these colleges.
```

```text
Refresh outdated financial aid information.
```

### Data Behavior

Reads:

- selected College Collection;
- colleges in collection;
- existing sources and facts;
- staleness metadata.

Writes:

- college sources;
- college facts;
- requirements;
- deadlines;
- AI action run;
- AI result;
- citations.

### MVP Guardrails

- Prefer official college sources.
- Store unsupported AI statements as summaries only, not as facts.
- Mark extracted data as "needs review" when confidence is low.
- Keep stale facts visible but clearly labeled.

## Requirements

### Goal

Show what the student specifically needs to submit or satisfy for each college.

This is where personalization matters most. The app should not only say:

```text
This college requires English proficiency.
```

It should say:

```text
Because you are an international applicant following the Romanian curriculum, this English proficiency requirement may apply. Your profile does not currently show a TOEFL, IELTS, Duolingo, or exemption.
```

### User Entry Points

- Collection page: `Check requirements`.
- Dashboard: `Missing requirements`.
- College page: `View personalized checklist`.
- AI command: "What am I missing for this list?"

### Main Interaction

```text
User selects College Collection
  -> selects Student Data Scope
  -> app filters applicable requirements
  -> AI explains ambiguous cases
  -> app creates checklist
  -> user saves tasks or dismisses non-applicable items
```

### Requirement Statuses

```text
Met
Missing
Unclear
Not applicable
Needs confirmation
```

### Requirement Categories

- academics;
- tests;
- language;
- documents;
- essays;
- recommendations;
- portfolio;
- financial forms;
- visa or residency;
- deadlines.

### What The User Sees

For each college:

```text
Required
- Transcript: missing
- English proficiency: unclear
- Recommendation letter: missing

Optional / Conditional
- SAT/ACT: optional
- Portfolio: not applicable unless applying to design

Deadline Risk
- Early Action due Nov 1
```

Each item should include:

- status;
- explanation;
- source citation;
- reason it applies to the student;
- action button: `Add task`, `Mark done`, `Not applicable`, `Ask why`.

### Example User Goals

```text
Tell me what documents I still need for my US college list.
```

```text
Check whether I need an English test for these universities.
```

```text
Create a checklist for each college in my final list.
```

### Data Behavior

Reads:

- selected College Collection;
- selected Student Profile Snapshot;
- selected Student Data Scope;
- sourced requirements;
- deadlines.

Writes:

- AI action run;
- structured Requirements result;
- citations;
- action items.

### MVP Guardrails

- Deterministic rules should handle obvious applicability.
- AI should handle explanation and uncertainty, not silently decide everything.
- Let users override statuses when they know more than the app.
- Store user overrides separately from sourced requirements.

## Fit

### Goal

Help the student understand how well each college fits their profile, goals, and constraints.

Fit should be framed as planning guidance, not a guaranteed admission prediction.

### User Entry Points

- Collection page: `Analyze fit`.
- Discover results: `Compare fit`.
- College page: `Why does this fit me?`
- AI command: "Which of these are reach, target, or safer options?"

### Main Interaction

```text
User selects College Collection
  -> selects Student Data Scope
  -> app gathers relevant sourced facts
  -> deterministic checks run first
  -> AI generates qualitative fit analysis
  -> user reviews fit by dimension
```

### Fit Dimensions

MVP dimensions:

- academic fit;
- program fit;
- requirement readiness;
- financial fit;
- location/preference fit;
- timeline risk.

Later dimensions:

- culture fit;
- career outcomes;
- research opportunities;
- visa/work policy;
- scholarship probability;
- essay strategy fit.

### Fit Labels

Use soft labels:

```text
Strong fit
Possible fit
Risky fit
Poor fit
Unknown
```

For admission competitiveness, use careful labels:

```text
Likely
Target
Reach
High reach
Unknown
```

Always explain what the label is based on.

### What The User Sees

For each college:

```text
Overall: Possible fit

Academic: Target/Reach
Program: Strong
Financial: Unknown
Requirements: 3 missing
Timeline: Risky, deadline soon

Why:
Your intended major matches the program, but your profile is missing English test information and financial aid data is not yet verified.
```

### Example User Goals

```text
Compare my fit across this college collection.
```

```text
Which schools are risky because of missing requirements or deadlines?
```

```text
Create a balanced list from these colleges.
```

### Data Behavior

Reads:

- selected College Collection;
- selected Student Profile Snapshot;
- selected Student Data Scope;
- requirements;
- deadlines;
- college facts;
- previous AI results if useful.

Writes:

- AI action run;
- structured Fit result;
- citations;
- optional cached fit summary.

### MVP Guardrails

- Avoid presenting fit as an exact score unless the formula is visible.
- Separate "admission competitiveness" from "personal fit".
- Show missing data that may change the result.
- Let users rerun Fit after updating the profile or research.

## Iterate

### Goal

Help the student improve their college list and application plan over time.

This feature turns one-time results into an ongoing workflow.

### User Entry Points

- Collection page: `Improve this list`.
- Fit result: `Make this list more balanced`.
- Requirements result: `Create application plan`.
- Dashboard: `Recommended next steps`.

### Main Interaction

```text
User opens a collection or result
  -> chooses improvement goal
  -> AI reviews current collection, fit, requirements, deadlines, and stale data
  -> AI suggests changes
  -> user accepts, rejects, or edits suggestions
  -> app writes collection changes or tasks
```

### Iteration Goals

MVP options:

- make list more balanced;
- reduce deadline risk;
- remove poor-fit colleges;
- add safer options;
- add financial-aid-friendly options;
- create a task plan;
- refresh stale research.

### Suggestion Types

```text
Add college
Remove college
Move to another collection
Copy collection
Refresh research
Create task
Ask user for missing information
```

### Example User Goals

```text
Make my US CS list more balanced.
```

```text
Remove colleges where international financial aid looks weak.
```

```text
Create a 30-day task plan from my missing requirements.
```

```text
Find safer alternatives to the high-reach schools in this collection.
```

### Data Behavior

Reads:

- College Collection;
- Fit results;
- Requirements results;
- deadlines;
- action items;
- stale research status;
- selected student profile scope.

Writes:

- new or copied College Collection;
- changed collection items after user confirmation;
- action items;
- AI action run;
- AI result.

### MVP Guardrails

- Ask confirmation before removing colleges.
- Explain why each suggested change matters.
- Keep the original collection intact when making major changes.
- Prefer "copy and modify" for experimental scenarios.

## Ask AI

### Goal

Let the student ask flexible questions while keeping answers grounded in selected app data.

The AI chat should not be a disconnected chatbot. It should be scoped.

### Required Context Controls

Before or during a question, the user can choose:

- College Collection;
- student data scope;
- source/freshness preference;
- whether to include previous AI results.

Example:

```text
Ask AI
College Collection: Current Application List
Student Data: Academic Fit
Use: verified sources only
```

### Example Questions

```text
Which colleges in this collection still need English proficiency proof?
```

```text
Which applications should I prioritize this week?
```

```text
Why did the app mark this college as risky?
```

```text
Compare TU Delft and Eindhoven for computer science.
```

### Answer Requirements

AI answers should include:

- direct answer;
- assumptions;
- citations when making factual claims;
- missing data;
- suggested next action.

### Data Behavior

Reads:

- selected College Collection;
- selected Student Data Scope;
- relevant facts, requirements, deadlines, tasks, and previous results.

Writes:

- AI action run;
- AI result;
- citations;
- optional action items if the user asks for tasks.

### MVP Guardrails

- If no collection is selected, answer generally and ask the user to choose one for personalized results.
- If sources are stale, say so.
- If a claim is unsupported, label it as an inference.

## Tasks

### Goal

Turn requirements, deadlines, and AI recommendations into an actionable plan.

### User Entry Points

- Dashboard: `Next Actions`.
- Requirements result: `Add missing requirements as tasks`.
- Iterate result: `Create plan`.
- College page: `Tasks for this college`.

### Main Interaction

```text
User reviews missing requirements or recommendations
  -> selects tasks to create
  -> app creates action items
  -> user tracks status
```

### Task Fields

MVP fields:

- title;
- description;
- college;
- due date;
- priority;
- status;
- source requirement;
- related AI result.

### Task Views

- by due date;
- by college;
- by status;
- urgent only;
- created by AI;
- manually created.

### Example Tasks

```text
Upload official transcript for Georgia Tech
Confirm English proficiency exemption for TU Delft
Draft Common App personal statement
Ask counselor for recommendation letter
Refresh financial aid research for NYU Abu Dhabi
```

### Data Behavior

Reads:

- action items;
- requirements;
- deadlines;
- AI results.

Writes:

- creates, updates, completes, dismisses, or edits action items.

## Sources

### Goal

Give the user confidence that the app's factual claims are traceable.

### User Entry Points

- Research result citations.
- Requirement item citations.
- Fit explanation citations.
- Dedicated `Sources` page.

### What The User Sees

For each source:

- title;
- college;
- URL or uploaded file;
- source type;
- retrieved date;
- freshness status;
- facts extracted from it;
- results that cite it.

### Source Freshness Labels

```text
Fresh
Possibly stale
Stale
Source changed
Needs review
```

### Data Behavior

Reads:

- college sources;
- facts;
- requirements;
- deadlines;
- citations.

Writes:

- source refresh requests;
- review status;
- new source versions.

## College Detail Page

### Goal

Give each college a focused workspace.

### Sections

```text
Overview
Programs
Requirements
Deadlines
Costs & Aid
Fit
Tasks
Sources
Notes
```

### Main Actions

- add/remove from collection;
- research this college;
- check requirements;
- analyze fit;
- create task;
- ask question about this college;
- refresh sources.

### Good MVP Behavior

The college page should always show which collection context the user is working in.

Example:

```text
Viewing TU Delft inside: Affordable Europe
```

This matters because the same college can belong to multiple collections for different goals.

## User Goals And Feature Paths

### Goal: Build A First College List

Best path:

```text
Onboarding
  -> Discover
  -> Save as College Collection
  -> Research collection
  -> Analyze fit
```

Feature support:

- Discover finds candidates.
- Collections save the working list.
- Research adds sourced facts.
- Fit compares options.

### Goal: Check What Requirements Apply

Best path:

```text
Profile
  -> Collection
  -> Requirements
  -> Create tasks
```

Feature support:

- Student Data Scope controls what profile data is used.
- Requirements personalizes sourced requirements.
- Tasks turn missing items into a checklist.

### Goal: Compare Colleges

Best path:

```text
Open Collection
  -> Fit
  -> Ask AI follow-up
  -> Iterate
```

Feature support:

- Fit compares by dimension.
- Ask AI explains differences.
- Iterate suggests list changes.

### Goal: Reduce Application Risk

Best path:

```text
Dashboard
  -> Deadlines and missing requirements
  -> Requirements
  -> Tasks
  -> Iterate
```

Feature support:

- Dashboard surfaces urgent risks.
- Requirements identifies missing items.
- Tasks organize the work.
- Iterate improves the plan.

### Goal: Improve A College List

Best path:

```text
Open Collection
  -> Fit
  -> Iterate
  -> Copy or update Collection
```

Feature support:

- Fit identifies weak spots.
- Iterate suggests changes.
- Collections preserve versions of the list.

### Goal: Research Known Colleges

Best path:

```text
Create Collection manually
  -> Research
  -> Requirements
  -> Sources
```

Feature support:

- Collection creates the scope.
- Research extracts sourced facts.
- Requirements personalizes those facts.
- Sources provide trust and review.

## MVP Feature Priority

### Build First

1. Profile basics and Student Data Scopes.
2. College search and manual College Collections.
3. Discover with filters and save-to-collection.
4. Research for deadlines, requirements, testing, language, and aid.
5. Requirements checklist.
6. Tasks.

### Build Second

1. Fit analysis.
2. Iterate list improvement.
3. Source refresh and staleness alerts.
4. Ask AI with collection and profile scope.
5. Collection copy/version workflows.

### Build Later

1. Counselor or parent collaboration.
2. Document uploads and essay review.
3. Calendar integrations.
4. Application portal tracking.
5. Scholarship matching.
6. Multi-student accounts.

## AI Interaction Pattern

Every AI feature should follow the same structure.

```text
1. User selects goal.
2. User selects College Collection.
3. User selects Student Data Scope.
4. App gathers deterministic database context.
5. AI returns structured output.
6. App validates output.
7. User reviews result.
8. App writes only confirmed or validated changes.
```

This keeps the AI powerful but bounded.

### AI Should Do

- summarize sourced research;
- extract requirements from source text;
- explain ambiguous policies;
- compare fit dimensions;
- suggest list changes;
- generate action plans;
- ask for missing information.

### Deterministic App Logic Should Do

- filter by explicit fields;
- enforce permissions;
- save collections;
- calculate dates and overdue status;
- apply simple requirement rules;
- validate AI output;
- store facts, results, citations, and tasks.

## Important UX Rules

1. Always show active scope.
   - The user should see which College Collection and Student Data Scope are being used.

2. Make uncertainty visible.
   - Use labels like `unclear`, `needs confirmation`, `stale`, and `unsupported`.

3. Never bury citations.
   - Any requirement, deadline, policy, or cost claim should have a visible source.

4. Let users accept or reject AI actions.
   - AI suggestions should not silently change collections or tasks.

5. Keep results reusable.
   - A good AI result should be savable, citeable, and usable in later workflows.

6. Keep onboarding progressive.
   - Ask for more student data when it unlocks a clear feature.

7. Separate facts from advice.
   - "Deadline is January 5" is a fact.
   - "Prioritize this college this week" is advice.

## Example End-To-End Session

```text
Student signs up.

The app asks:
- graduation year;
- country;
- curriculum;
- intended major;
- preferred countries.

Student chooses:
"Find colleges."

The app opens Discover.

Student enters:
"English-taught computer science in Europe, preferably affordable."

The app applies filters and AI ranking.

Student saves 12 colleges as:
"Europe CS Longlist"

The app asks:
"Research requirements and deadlines for this collection?"

Student chooses yes.

Research extracts sourced facts.

The app shows:
- 9 colleges researched;
- 3 need more sources;
- 18 deadlines found;
- 42 requirements found.

Student runs Requirements using:
"Basic + Academic profile"

The app shows:
- 11 missing items;
- 4 unclear items;
- 3 urgent deadline risks.

Student creates tasks.

Later, the student runs Fit.

The app says:
- 3 strong fits;
- 5 possible fits;
- 4 risky fits.

Student runs Iterate:
"Make this list more balanced and affordable."

The app suggests:
- copy collection;
- remove 2 poor financial-fit colleges;
- add 4 safer/cheaper colleges;
- refresh aid research for 3 colleges.

Student accepts selected changes.
```

## Success Criteria

The MVP is working if a student can:

- create a student profile;
- create at least one College Collection;
- discover colleges and save them;
- research a selected collection;
- see sourced requirements and deadlines;
- understand what is missing for their own profile;
- create tasks from missing requirements;
- compare fit across colleges;
- improve or copy a collection based on AI recommendations.

The product should feel less like "ask a chatbot everything again" and more like "build a living admission workspace that gets smarter as I add data."
