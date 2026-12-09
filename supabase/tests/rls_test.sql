-- RLS & schema tests. Run with: npm run test:db
\set ON_ERROR_STOP on
\set QUIET on

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', label; end if;
  raise notice 'PASS: %', label;
end $$;

create function tests.expect_error(stmt text, label text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    raise notice 'PASS: % (blocked: %)', label, sqlerrm;
    return;
  end;
  raise exception 'FAIL: % (statement was allowed)', label;
end $$;

create function tests.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true),
         set_config('role', 'authenticated', true);
$$;
create function tests.as_anon() returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"anon"}', true), set_config('role', 'anon', true);
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- ---------- Fixtures (as superuser) ----------
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@example.test', '{"full_name":"User A","locale":"en"}'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@example.test', '{"full_name":"User B"}');

select tests.ok((select count(*) = 2 from public.profiles), 'signup trigger creates profiles');
select tests.ok((select count(*) = 2 from public.user_settings), 'signup trigger creates settings');
select tests.ok((select preferred_locale = 'en' from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'locale from metadata');
select tests.ok((select preferred_locale = 'ar' from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000002'), 'Arabic is the default locale');
select tests.ok((select count(*) = 8 from public.resume_templates where is_active), '8 active templates seeded');
select tests.ok(
  (select count(*) = 18 from pg_tables where schemaname = 'public' and rowsecurity),
  'RLS enabled on all 18 tables');

-- ---------- User A creates data ----------
begin;
select tests.as_user('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.resumes (id, user_id, title) values ('aaaaaaaa-1111-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'A resume');
insert into public.resume_personal_info (resume_id, full_name) values ('aaaaaaaa-1111-4000-8000-000000000001', 'User A');
insert into public.resume_experience (resume_id, company, job_title) values ('aaaaaaaa-1111-4000-8000-000000000001', 'Acme', 'Accountant');
insert into public.resume_skills (resume_id, name) values ('aaaaaaaa-1111-4000-8000-000000000001', 'Excel');
insert into public.job_descriptions (id, user_id, content) values ('aaaaaaaa-2222-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'We need an accountant with Excel and VAT experience.');
insert into public.ats_analyses (id, user_id, resume_id, job_description_id, source, score, engine_version)
  values ('aaaaaaaa-3333-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000001', 'aaaaaaaa-2222-4000-8000-000000000001', 'builder', 72, 'test');
insert into public.ats_keywords (analysis_id, keyword, found) values ('aaaaaaaa-3333-4000-8000-000000000001', 'excel', true);
select tests.ok((select count(*) = 1 from public.resumes), 'A sees own resume');
select tests.ok((select count(*) = 1 from public.resume_experience), 'A sees own experience');
select tests.ok((select (public.export_my_data() -> 'resumes' -> 0 -> 'resume' ->> 'title') = 'A resume'), 'A can export own data');
select tests.expect_error($$insert into public.resumes (user_id, title) values ('bbbbbbbb-0000-4000-8000-000000000002', 'spoof')$$, 'A cannot create a resume for B');
select tests.expect_error($$select public.admin_stats()$$, 'non-admin cannot read admin stats');
select tests.expect_error($$insert into public.admin_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000000001', 'super_admin')$$, 'user cannot make themself admin');
select tests.expect_error($$insert into public.profiles (id) values (gen_random_uuid())$$, 'user cannot insert profiles directly');
commit;

-- ---------- User B tries to reach A's data ----------
begin;
select tests.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select tests.ok((select count(*) = 0 from public.resumes), 'B cannot see A resumes');
select tests.ok((select count(*) = 0 from public.resume_personal_info), 'B cannot see A personal info');
select tests.ok((select count(*) = 0 from public.ats_analyses), 'B cannot see A analyses');
select tests.ok((select count(*) = 0 from public.ats_keywords), 'B cannot see A keywords');
select tests.ok((select count(*) = 0 from public.job_descriptions), 'B cannot see A job descriptions');
select tests.ok((select count(*) = 1 from public.profiles), 'B sees only own profile');
with u as (update public.resumes set title = 'hacked' returning 1) select tests.ok((select count(*) = 0 from u), 'B cannot update A resume');
with d as (delete from public.resume_experience returning 1) select tests.ok((select count(*) = 0 from d), 'B cannot delete A experience');
select tests.expect_error($$insert into public.resume_experience (resume_id, company, job_title) values ('aaaaaaaa-1111-4000-8000-000000000001', 'x', 'y')$$, 'B cannot add sections to A resume');
select tests.expect_error($$insert into public.ats_analyses (user_id, resume_id, source, score, engine_version) values ('bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-1111-4000-8000-000000000001', 'builder', 1, 't')$$, 'B cannot link an analysis to A resume');
select tests.expect_error($$insert into public.cover_letters (user_id, job_description_id) values ('bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-2222-4000-8000-000000000001')$$, 'B cannot link a cover letter to A job description');
select tests.expect_error($$insert into public.resumes (user_id, tailored_from) values ('bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-1111-4000-8000-000000000001')$$, 'B cannot tailor from A resume');
select tests.expect_error($$insert into public.ats_keywords (analysis_id, keyword, found) values ('aaaaaaaa-3333-4000-8000-000000000001', 'x', true)$$, 'B cannot add keywords to A analysis');
select tests.expect_error($$insert into public.resume_templates (slug, category, name_ar, name_en) values ('evil', 'technical', 'x', 'x')$$, 'non-admin cannot create templates');
select tests.expect_error($$insert into public.activity_logs (user_id, action) values ('aaaaaaaa-0000-4000-8000-000000000001', 'spoof')$$, 'B cannot write logs as A');
select tests.ok((select count(*) = 0 from public.activity_logs), 'non-admin cannot read logs');
commit;

-- ---------- Anonymous visitor ----------
begin;
select tests.as_anon();
select tests.ok((select count(*) = 8 from public.resume_templates), 'anon can list active templates');
select tests.expect_error($$select 1 from public.resumes$$, 'anon has no access to resumes');
select tests.expect_error($$select public.export_my_data()$$, 'anon cannot call export');
commit;

-- ---------- Admin ----------
insert into public.admin_roles (user_id, role) values ('bbbbbbbb-0000-4000-8000-000000000002', 'super_admin');
begin;
select tests.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select tests.ok((select (public.admin_stats() ->> 'total_resumes')::int = 1), 'admin sees aggregate stats');
select tests.ok((select count(*) = 0 from public.resumes), 'admin still cannot read other users resume content');
update public.resume_templates set is_active = false where slug = 'academic';
select tests.ok((select count(*) = 8 from public.resume_templates), 'admin sees inactive templates');
with d as (delete from public.admin_roles where user_id = 'bbbbbbbb-0000-4000-8000-000000000002' returning 1) select tests.ok((select count(*) = 0 from d), 'super admin cannot remove own role');
commit;

begin;
select tests.as_anon();
select tests.ok((select count(*) = 7 from public.resume_templates), 'inactive template hidden from public');
commit;

-- ---------- Timestamps & account deletion ----------
select tests.ok((select updated_at >= created_at from public.resumes where id = 'aaaaaaaa-1111-4000-8000-000000000001'), 'updated_at maintained');
delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select tests.ok((select count(*) = 0 from public.resumes), 'deleting the account removes resumes');
select tests.ok((select count(*) = 0 from public.ats_keywords), 'deleting the account removes analyses and keywords');
select tests.ok((select count(*) = 0 from public.job_descriptions), 'deleting the account removes job descriptions');

\echo 'ALL DATABASE TESTS PASSED'
