-- Explicit Data API grants, so the app works whether or not the project
-- has "Grant API access to new tables automatically" enabled.
-- Access is still restricted row-by-row by the RLS policies.
grant usage on schema public to anon, authenticated, service_role;

grant select on public.resume_templates to anon;

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Profiles and settings rows are created by the signup trigger only.
revoke insert, delete on public.profiles from authenticated;
revoke insert, delete on public.user_settings from authenticated;
