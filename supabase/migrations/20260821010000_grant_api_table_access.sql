-- PostgREST roles still need table privileges in addition to RLS policies.
-- This also lets the server-only demo provisioner seed the requested account.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all privileges on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
