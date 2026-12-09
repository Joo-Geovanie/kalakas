-- ============================================================================
-- KalaKas - Grant Privileges untuk role Supabase (authenticated & service_role)
-- Wajib dijalankan pada proyek Supabase baru agar REST API & Backend tidak 403
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;
