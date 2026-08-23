-- Pathwise core admissions workspace. Apply with Supabase CLI or the SQL editor.
create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, email) values (new.id, coalesce(new.email, '')) on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;

create table public.student_profiles (
  id uuid primary key default gen_random_uuid(), user_id uuid not null unique references public.users(id) on delete cascade,
  display_name text, graduation_year int, country_of_residence text, citizenships text[] not null default '{}', curriculum text,
  intended_degree_level text not null default 'undergraduate' check (intended_degree_level in ('undergraduate','graduate')),
  intended_majors text[] not null default '{}', preferred_countries text[] not null default '{}', languages text[] not null default '{}',
  profile_data jsonb not null default '{}', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index student_profiles_user_idx on public.student_profiles(user_id);

create table public.student_profile_snapshots (
  id uuid primary key default gen_random_uuid(), student_profile_id uuid not null references public.student_profiles(id) on delete cascade,
  snapshot_data jsonb not null, created_at timestamptz not null default now(), reason text
);
create index student_profile_snapshots_profile_idx on public.student_profile_snapshots(student_profile_id, created_at desc);

create table public.student_data_scopes (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id) on delete cascade,
  name text not null, included_sections text[] not null, excluded_sections text[] not null default '{}', redactions jsonb not null default '{}',
  is_default boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (cardinality(included_sections) > 0)
);
create unique index student_data_scopes_default_one_idx on public.student_data_scopes(user_id) where is_default;
create index student_data_scopes_user_idx on public.student_data_scopes(user_id);

create table public.colleges (
  id uuid primary key default gen_random_uuid(), name text not null, country text not null, state_region text, city text, website_url text,
  normalized_name text not null, external_ids jsonb not null default '{}', created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(normalized_name, country)
);
create index colleges_country_idx on public.colleges(country);
create index colleges_name_search_idx on public.colleges using gin(to_tsvector('simple', name));

create table public.programs (
  id uuid primary key default gen_random_uuid(), college_id uuid not null references public.colleges(id) on delete cascade,
  name text not null, degree_level text not null default 'undergraduate', department text, tags text[] not null default '{}', source_id uuid,
  created_at timestamptz not null default now(), unique(college_id, name, degree_level)
);
create index programs_college_idx on public.programs(college_id);
create index programs_tags_idx on public.programs using gin(tags);

create table public.college_collections (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id) on delete cascade,
  name text not null, description text, creation_method text not null check (creation_method in ('manual','filter','ai_search','copied','import')),
  filters_used jsonb not null default '{}', is_archived boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(user_id, name)
);
create index college_collections_user_idx on public.college_collections(user_id, is_archived, updated_at desc);

create table public.college_collection_items (
  collection_id uuid not null references public.college_collections(id) on delete cascade, college_id uuid not null references public.colleges(id) on delete cascade,
  added_by text not null default 'user', reason text, tags text[] not null default '{}', position int, added_at timestamptz not null default now(), primary key(collection_id, college_id)
);
create index collection_items_college_idx on public.college_collection_items(college_id);

create table public.college_sources (
  id uuid primary key default gen_random_uuid(), college_id uuid references public.colleges(id) on delete cascade,
  source_type text not null check (source_type in ('official_page','pdf','dataset','user_upload','manual_note','third_party')),
  title text, url text, publisher text, retrieved_at timestamptz not null default now(), published_at date, content_hash text, raw_text text,
  metadata jsonb not null default '{}', unique(url, content_hash)
);
create index college_sources_college_idx on public.college_sources(college_id, retrieved_at desc);

create table public.college_facts (
  id uuid primary key default gen_random_uuid(), college_id uuid not null references public.colleges(id) on delete cascade, source_id uuid not null references public.college_sources(id),
  fact_type text not null, fact_key text not null, value_text text, value_number numeric, value_date date, value_json jsonb not null default '{}',
  confidence numeric check (confidence >= 0 and confidence <= 1), effective_cycle text, verified_at timestamptz, stale_after timestamptz,
  superseded_by uuid references public.college_facts(id), created_at timestamptz not null default now()
);
create index college_facts_lookup_idx on public.college_facts(college_id, fact_type, fact_key, effective_cycle);
create index college_facts_staleness_idx on public.college_facts(stale_after) where superseded_by is null;

create table public.requirements (
  id uuid primary key default gen_random_uuid(), college_id uuid not null references public.colleges(id) on delete cascade, program_id uuid references public.programs(id) on delete set null,
  source_id uuid not null references public.college_sources(id), requirement_type text not null check (requirement_type in ('academic','test','language','document','essay','portfolio','financial','visa','other')),
  title text not null, description text not null, applies_to jsonb not null default '{}', is_required boolean not null default true,
  effective_cycle text, verified_at timestamptz, stale_after timestamptz, superseded_by uuid references public.requirements(id), created_at timestamptz not null default now()
);
create index requirements_college_type_idx on public.requirements(college_id, requirement_type, effective_cycle) where superseded_by is null;
create index requirements_applies_to_idx on public.requirements using gin(applies_to);

create table public.deadlines (
  id uuid primary key default gen_random_uuid(), college_id uuid not null references public.colleges(id) on delete cascade, program_id uuid references public.programs(id) on delete set null,
  source_id uuid not null references public.college_sources(id), deadline_type text not null, application_round text, due_date date not null, timezone text,
  effective_cycle text not null, notes text, verified_at timestamptz, stale_after timestamptz, superseded_by uuid references public.deadlines(id), created_at timestamptz not null default now()
);
create index deadlines_due_idx on public.deadlines(due_date, effective_cycle) where superseded_by is null;
create index deadlines_college_idx on public.deadlines(college_id, effective_cycle) where superseded_by is null;

create table public.ai_action_runs (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id) on delete cascade,
  action_type text not null check (action_type in ('discover','research','requirements','fit','iterate','question')),
  college_collection_id uuid references public.college_collections(id) on delete set null, student_profile_snapshot_id uuid references public.student_profile_snapshots(id) on delete set null,
  student_data_scope_id uuid references public.student_data_scopes(id) on delete set null, user_prompt text, input_summary jsonb not null default '{}',
  provider text not null default 'featherless', model text, model_role text, prompt_version text, request_metadata jsonb not null default '{}',
  status text not null default 'queued' check (status in ('queued','running','completed','failed','cancelled')), started_at timestamptz, completed_at timestamptz, created_at timestamptz not null default now()
);
create index ai_action_runs_user_idx on public.ai_action_runs(user_id, created_at desc);
create index ai_action_runs_collection_idx on public.ai_action_runs(college_collection_id, created_at desc);

create table public.ai_results (
  id uuid primary key default gen_random_uuid(), ai_action_run_id uuid not null references public.ai_action_runs(id) on delete cascade,
  result_type text not null, title text, summary text, result_json jsonb not null, confidence numeric check (confidence >= 0 and confidence <= 1), created_at timestamptz not null default now()
);
create index ai_results_run_idx on public.ai_results(ai_action_run_id);

create table public.ai_result_citations (
  id uuid primary key default gen_random_uuid(), ai_result_id uuid not null references public.ai_results(id) on delete cascade, source_id uuid references public.college_sources(id),
  college_fact_id uuid references public.college_facts(id), requirement_id uuid references public.requirements(id), deadline_id uuid references public.deadlines(id),
  quote text, location text, relevance text, created_at timestamptz not null default now()
);
create index ai_result_citations_result_idx on public.ai_result_citations(ai_result_id);

create table public.action_items (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id) on delete cascade, college_id uuid references public.colleges(id) on delete cascade,
  ai_result_id uuid references public.ai_results(id) on delete set null, title text not null, description text,
  status text not null default 'todo' check (status in ('todo','in_progress','done','blocked','dismissed')), priority text not null default 'medium' check (priority in ('low','medium','high')),
  due_date date, source_requirement_id uuid references public.requirements(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index action_items_user_status_idx on public.action_items(user_id, status, due_date);

create trigger student_profiles_updated before update on public.student_profiles for each row execute procedure public.set_updated_at();
create trigger student_data_scopes_updated before update on public.student_data_scopes for each row execute procedure public.set_updated_at();
create trigger collections_updated before update on public.college_collections for each row execute procedure public.set_updated_at();
create trigger action_items_updated before update on public.action_items for each row execute procedure public.set_updated_at();

-- Authentication-scoped access. The service-role key, used only in server routes, bypasses RLS for vetted catalog ingestion.
alter table public.users enable row level security;
alter table public.student_profiles enable row level security;
alter table public.student_profile_snapshots enable row level security;
alter table public.student_data_scopes enable row level security;
alter table public.colleges enable row level security;
alter table public.programs enable row level security;
alter table public.college_collections enable row level security;
alter table public.college_collection_items enable row level security;
alter table public.college_sources enable row level security;
alter table public.college_facts enable row level security;
alter table public.requirements enable row level security;
alter table public.deadlines enable row level security;
alter table public.ai_action_runs enable row level security;
alter table public.ai_results enable row level security;
alter table public.ai_result_citations enable row level security;
alter table public.action_items enable row level security;

create policy "users read own" on public.users for select using (id = auth.uid());
create policy "profiles own" on public.student_profiles for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "snapshots via own profile" on public.student_profile_snapshots for all using (exists (select 1 from public.student_profiles p where p.id = student_profile_id and p.user_id = auth.uid())) with check (exists (select 1 from public.student_profiles p where p.id = student_profile_id and p.user_id = auth.uid()));
create policy "scopes own" on public.student_data_scopes for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "authenticated catalog read" on public.colleges for select to authenticated using (true);
create policy "authenticated program read" on public.programs for select to authenticated using (true);
create policy "collections own" on public.college_collections for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "items through own collection" on public.college_collection_items for all using (exists (select 1 from public.college_collections c where c.id = collection_id and c.user_id = auth.uid())) with check (exists (select 1 from public.college_collections c where c.id = collection_id and c.user_id = auth.uid()));
create policy "authenticated sources read" on public.college_sources for select to authenticated using (true);
create policy "authenticated facts read" on public.college_facts for select to authenticated using (true);
create policy "authenticated requirements read" on public.requirements for select to authenticated using (true);
create policy "authenticated deadlines read" on public.deadlines for select to authenticated using (true);
create policy "runs own" on public.ai_action_runs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "results through own run" on public.ai_results for all using (exists (select 1 from public.ai_action_runs r where r.id = ai_action_run_id and r.user_id = auth.uid())) with check (exists (select 1 from public.ai_action_runs r where r.id = ai_action_run_id and r.user_id = auth.uid()));
create policy "citations through own result" on public.ai_result_citations for all using (exists (select 1 from public.ai_results x join public.ai_action_runs r on r.id = x.ai_action_run_id where x.id = ai_result_id and r.user_id = auth.uid())) with check (exists (select 1 from public.ai_results x join public.ai_action_runs r on r.id = x.ai_action_run_id where x.id = ai_result_id and r.user_id = auth.uid()));
create policy "tasks own" on public.action_items for all using (user_id = auth.uid()) with check (user_id = auth.uid());
