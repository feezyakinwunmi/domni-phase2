-- Run once in the Supabase SQL editor (safe to run again).
--
-- WHY: the browser ships your public "anon" Supabase key, so anyone can query
-- tables directly through Supabase's REST API unless Row Level Security blocks
-- them. The old rls-policies.sql made every profile (emails, phone numbers,
-- bank account numbers) readable by anyone, and several newer tables
-- (registration answers, partner applications, comments…) had no RLS at all.
--
-- DOMNINE never reads tables through that API: all data goes through the server
-- (Prisma, as the database owner, which bypasses RLS) after checking who is
-- logged in and what they own. So the right setting is: no direct table access
-- for anon or logged-in browser users, on every table. Storage buckets and the
-- signup trigger are not affected.

do $$
declare
  t record;
  p record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    -- Remove every existing policy so nothing is readable through the public API.
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t.tablename loop
      execute format('drop policy if exists %I on public.%I', p.policyname, t.tablename);
    end loop;
  end loop;
end $$;

-- Belt and braces: browser roles get no table privileges at all, now or for tables created later.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- Check: every row should say rls_enabled = true, and the policy count should be 0.
select c.relname as table_name, c.relrowsecurity as rls_enabled,
       (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by 1;
