-- User decisions remain separate from sourced requirement records.
create table if not exists public.requirement_status_overrides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  requirement_id uuid not null references public.requirements(id) on delete cascade,
  status text not null check (status in ('met','missing','unclear','not_applicable','needs_confirmation')),
  note text,
  updated_at timestamptz not null default now(),
  unique(user_id, requirement_id)
);
create index if not exists requirement_overrides_user_idx on public.requirement_status_overrides(user_id, updated_at desc);
alter table public.requirement_status_overrides enable row level security;
create policy "requirement overrides own" on public.requirement_status_overrides for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.requirement_status_overrides to authenticated;
grant all privileges on public.requirement_status_overrides to service_role;
