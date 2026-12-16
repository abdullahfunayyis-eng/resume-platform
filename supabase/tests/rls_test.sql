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
  (select count(*) = 26 from pg_tables where schemaname = 'public' and rowsecurity),
  'RLS enabled on all 26 tables');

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

-- ---------- save_resume_document ----------
begin;
select tests.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select public.save_resume_document('aaaaaaaa-1111-4000-8000-000000000001', $j${
  "title": "Senior Accountant CV", "locale": "en", "target_job_title": "Senior Accountant",
  "professional_summary": "Accountant with 5 years of experience.", "years_of_experience": "5",
  "section_order": ["summary","skills","experience","education","certifications","languages","projects"],
  "personal": {"full_name": "User A", "email": "a@example.test", "city": "Riyadh"},
  "experience": [
    {"company": "Acme", "job_title": "Accountant", "start_date": "2021-01-01", "end_date": "2022-01-01", "is_current": true},
    {"company": "", "job_title": "Draft entry"}
  ],
  "education": [{"institution": "KSU", "degree": "BSc", "graduation_year": "2019"}],
  "skills": [{"name": "Excel", "category": "technical"}, {"name": "  ", "category": "soft"}, {"name": "VAT"}],
  "certifications": [{"name": "SOCPA", "issued_on": "2022-05-01"}],
  "languages": [{"language": "Arabic", "proficiency": "native"}],
  "projects": []
}$j$::jsonb);
select tests.ok((select title = 'Senior Accountant CV' and locale = 'en' and years_of_experience = 5 from public.resumes where id = 'aaaaaaaa-1111-4000-8000-000000000001'), 'doc save updates resume fields');
select tests.ok((select section_order[2] = 'skills' from public.resumes where id = 'aaaaaaaa-1111-4000-8000-000000000001'), 'doc save keeps section order');
select tests.ok((select count(*) = 2 from public.resume_experience), 'doc save replaces experience list (incl. draft entry)');
select tests.ok((select end_date is null from public.resume_experience where position = 0), 'current job clears end date');
select tests.ok((select string_agg(name, ',' order by position) = 'Excel,VAT' from public.resume_skills), 'blank skills dropped, order kept');
select tests.ok((select category = 'professional' from public.resume_skills where name = 'VAT'), 'skill category defaults to professional');
select tests.ok((select city = 'Riyadh' and phone is null from public.resume_personal_info), 'personal info upserted');
select tests.expect_error($$select public.save_resume_document(gen_random_uuid(), '{}'::jsonb)$$, 'saving an unknown resume fails');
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
select tests.expect_error($$select public.save_resume_document('aaaaaaaa-1111-4000-8000-000000000001', '{"title":"hacked"}'::jsonb)$$, 'B cannot save into A resume');
select tests.expect_error($$insert into public.contact_messages (user_id, name, email, message) values ('aaaaaaaa-0000-4000-8000-000000000001', 'x y', 'b@example.test', 'pretending to be A here')$$, 'B cannot send a contact message as A');
insert into public.contact_messages (user_id, name, email, message) values ('bbbbbbbb-0000-4000-8000-000000000002', 'User B', 'b@example.test', 'Hello from user B, a real message.');
select tests.ok((select count(*) = 0 from public.contact_messages), 'non-admin cannot read contact messages');
commit;

-- ---------- Anonymous visitor ----------
begin;
select tests.as_anon();
select tests.ok((select count(*) = 8 from public.resume_templates), 'anon can list active templates');
select tests.expect_error($$select 1 from public.resumes$$, 'anon has no access to resumes');
select tests.expect_error($$select public.export_my_data()$$, 'anon cannot call export');
insert into public.contact_messages (name, email, message, locale) values ('زائر', 'guest@example.test', 'رسالة من زائر غير مسجل', 'ar');
select tests.ok(true, 'anon can send a contact message');
select tests.expect_error($$select 1 from public.contact_messages$$, 'anon cannot read contact messages');
select tests.expect_error($$insert into public.contact_messages (name, email, message) values ('x', 'a@b.c', 'short')$$, 'contact message length is enforced');
select tests.expect_error($$select public.save_resume_document('aaaaaaaa-1111-4000-8000-000000000001', '{}'::jsonb)$$, 'anon cannot save resumes');
commit;

-- ---------- Admin ----------
insert into public.admin_roles (user_id, role) values ('bbbbbbbb-0000-4000-8000-000000000002', 'super_admin');
begin;
select tests.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select tests.ok((select (public.admin_stats() ->> 'total_resumes')::int = 1), 'admin sees aggregate stats');
select tests.ok((select count(*) = 2 from public.contact_messages), 'admin can read contact messages');
select tests.ok((select count(*) = 0 from public.resumes), 'admin still cannot read other users resume content');
update public.resume_templates set is_active = false where slug = 'academic';
select tests.ok((select count(*) = 8 from public.resume_templates), 'admin sees inactive templates');
with d as (delete from public.admin_roles where user_id = 'bbbbbbbb-0000-4000-8000-000000000002' returning 1) select tests.ok((select count(*) = 0 from d), 'super admin cannot remove own role');
commit;

begin;
select tests.as_anon();
select tests.ok((select count(*) = 7 from public.resume_templates), 'inactive template hidden from public');
commit;

-- ---------- Admin panel functions (006) ----------
begin;
select tests.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select tests.expect_error($$select * from public.admin_list_users()$$, 'normal user cannot list users');
select tests.expect_error($$select * from public.admin_daily()$$, 'normal user cannot read daily stats');
select tests.expect_error($$select public.admin_grant_role('a@example.test', 'super_admin')$$, 'normal user cannot grant themselves a role');
select tests.expect_error($$insert into public.activity_logs (user_id, action) values ('aaaaaaaa-0000-4000-8000-000000000001', 'admin.role.granted')$$, 'normal user cannot forge admin audit entries');
commit;

begin;
select tests.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select tests.ok((select count(*) = 2 and max(total_count) = 2 from public.admin_list_users()), 'admin lists all users');
select tests.ok((select resumes = 1 from public.admin_list_users('a@example') where email = 'a@example.test'), 'admin sees counts per user (search works)');
select tests.ok((select count(*) = 30 from public.admin_daily(30)), 'daily series has one row per day');
select tests.ok((select public.admin_grant_role('A@Example.test', 'moderator') = 'aaaaaaaa-0000-4000-8000-000000000001'), 'super admin grants a role by e-mail (case-insensitive)');
select tests.expect_error($$select public.admin_grant_role('nobody@example.test', 'admin')$$, 'unknown e-mail is rejected');
select tests.expect_error($$select public.admin_revoke_role('bbbbbbbb-0000-4000-8000-000000000002')$$, 'super admin cannot revoke own role');
select tests.ok((select count(*) >= 1 from public.admin_audit() where action = 'admin.role.granted' and target_email = 'a@example.test'), 'role change is in the audit trail');
commit;

begin;
select tests.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select tests.ok((select public.is_admin()), 'moderator is an admin');
select tests.expect_error($$select public.admin_grant_role('a@example.test', 'super_admin')$$, 'moderator cannot escalate to super admin');
select tests.ok((select count(*) = 2 from public.admin_list_users()), 'moderator can list users');
commit;

begin;
select tests.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select public.admin_revoke_role('aaaaaaaa-0000-4000-8000-000000000001');
commit;
begin;
select tests.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select tests.ok((select not public.is_admin()), 'revoked role takes effect');
commit;

-- ---------- Job applications (007) ----------
begin;
select tests.as_user('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.job_applications (id, user_id, company, job_title, status, resume_id, follow_up_on)
values ('aaaaaaaa-7777-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'شركة الأفق', 'محاسب', 'applied', 'aaaaaaaa-1111-4000-8000-000000000001', current_date + 3);
update public.job_applications set status = 'interview' where id = 'aaaaaaaa-7777-4000-8000-000000000001';
update public.job_applications set notes = 'x' where id = 'aaaaaaaa-7777-4000-8000-000000000001';
select tests.ok((select count(*) = 2 from public.job_application_events where application_id = 'aaaaaaaa-7777-4000-8000-000000000001'), 'status history records insert and each status change only');
select tests.ok((select jsonb_array_length(public.export_my_data() -> 'job_applications') = 1), 'data export includes applications');
select tests.expect_error($$insert into public.job_application_events (application_id, status) values ('aaaaaaaa-7777-4000-8000-000000000001', 'offer')$$, 'users cannot forge status history');
commit;

begin;
select tests.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select tests.ok((select count(*) = 0 from public.job_applications), 'B cannot see A applications');
select tests.ok((select count(*) = 0 from public.job_application_events), 'B cannot see A application history');
select tests.expect_error($$insert into public.job_applications (user_id, company, job_title, resume_id) values ('bbbbbbbb-0000-4000-8000-000000000002', 'X', 'Y', 'aaaaaaaa-1111-4000-8000-000000000001')$$, 'B cannot link A resume to an application');
with u as (update public.job_applications set status = 'rejected' returning 1) select tests.ok((select count(*) = 0 from u), 'B cannot change A application');
commit;

begin;
select tests.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select tests.expect_error($$insert into public.job_applications (user_id, company, job_title) values ('aaaaaaaa-0000-4000-8000-000000000001', '', 'Y')$$, 'company is required');
commit;

-- ---------- Timestamps & account deletion ----------
select tests.ok((select updated_at >= created_at from public.resumes where id = 'aaaaaaaa-1111-4000-8000-000000000001'), 'updated_at maintained');
delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select tests.ok((select count(*) = 0 from public.resumes), 'deleting the account removes resumes');
select tests.ok((select count(*) = 0 from public.ats_keywords), 'deleting the account removes analyses and keywords');
select tests.ok((select count(*) = 0 from public.job_descriptions), 'deleting the account removes job descriptions');
select tests.ok((select count(*) = 0 from public.job_applications), 'deleting the account removes applications');

-- ---------- Customer feedback (008) ----------
begin;
select tests.as_anon();
insert into public.customer_feedback (reference, client_token, branch_id, customer_type, visit_date, service_type,
  rate_speed, rate_quality, rate_staff, rate_reception, rate_punctuality, rate_procedures,
  price_perception, price_clear, price_fits_quality, overall_satisfaction, recommend, kind, topic, title, details, wants_contact)
select 'FB-261216-AAAAA', '11111111-1111-4111-8111-111111111111', b.id, 'individual', '2026-12-15', 'Test service',
  4, 4, 4, 4, 4, 4, 'good', 'yes', 'yes', 4, 'yes', 'complaint', 'price', 'Price too high', 'The price is higher than expected', false
from public.feedback_branches b where b.is_default;
select tests.expect_error($$select 1 from public.customer_feedback$$, 'anonymous visitors cannot read evaluations');
select tests.expect_error($$select 1 from public.feedback_history$$, 'anonymous visitors cannot read the change log');
select tests.expect_error($$insert into public.customer_feedback (reference, client_token, branch_id, customer_type, visit_date, service_type, rate_speed, rate_quality, rate_staff, rate_reception, rate_punctuality, rate_procedures, price_perception, price_clear, price_fits_quality, overall_satisfaction, recommend, kind, title, details, status) select 'FB-261216-BBBBB', '22222222-2222-4222-8222-222222222222', b.id, 'individual', '2026-12-15', 'x', 5,5,5,5,5,5,'good','yes','yes',5,'yes','praise','Fake resolved','Trying to start resolved',  'resolved' from public.feedback_branches b where b.is_default$$, 'a public submission cannot start as resolved');
select tests.expect_error($$insert into public.customer_feedback (reference, client_token, branch_id, customer_type, visit_date, service_type, rate_speed, rate_quality, rate_staff, rate_reception, rate_punctuality, rate_procedures, price_perception, price_clear, price_fits_quality, overall_satisfaction, recommend, kind, title, details) select 'FB-261216-CCCCC', '33333333-3333-4333-8333-333333333333', b.id, 'individual', '2026-12-15', 'x', 6,5,5,5,5,5,'good','yes','yes',5,'yes','praise','Bad stars','Six stars is out of range'  from public.feedback_branches b where b.is_default$$, 'stars above 5 are rejected');
select tests.expect_error($$insert into public.customer_feedback (reference, client_token, branch_id, customer_type, visit_date, service_type, rate_speed, rate_quality, rate_staff, rate_reception, rate_punctuality, rate_procedures, price_perception, price_clear, price_fits_quality, overall_satisfaction, recommend, kind, topic, title, details, wants_contact) select 'FB-261216-DDDDD', '44444444-4444-4444-8444-444444444444', b.id, 'individual', '2026-12-15', 'x', 5,5,5,5,5,5,'good','yes','yes',5,'yes','complaint','price','Wants contact','They want a callback but gave no phone', true from public.feedback_branches b where b.is_default$$, 'contact request needs a phone number');
select tests.expect_error($$update public.customer_feedback set status = 'closed'$$, 'anonymous visitors cannot change evaluations');
commit;

begin;
select tests.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select tests.ok((select count(*) = 1 from public.customer_feedback), 'admin reads evaluations');
update public.customer_feedback set status = 'in_progress', action_taken = 'Reviewed the price list' where reference = 'FB-261216-AAAAA';
select tests.ok((select count(*) = 1 from public.feedback_history where field = 'status' and new_value = 'in_progress'), 'status change is written to the change log by the database');
select tests.ok((select count(*) = 1 from public.feedback_history where field = 'action_taken'), 'action taken change is logged');
update public.customer_feedback set status = 'resolved' where reference = 'FB-261216-AAAAA';
select tests.ok((select resolved_at is not null from public.customer_feedback where reference = 'FB-261216-AAAAA'), 'resolved_at is set when resolved');
update public.customer_feedback set status = 'in_review' where reference = 'FB-261216-AAAAA';
select tests.ok((select resolved_at is null from public.customer_feedback where reference = 'FB-261216-AAAAA'), 'resolved_at clears when reopened');
select tests.expect_error($$update public.customer_feedback set title = 'Edited by admin'$$, 'admins cannot rewrite the customer text');
select tests.expect_error($$update public.customer_feedback set rate_speed = 1$$, 'admins cannot change customer ratings');
select tests.expect_error($$delete from public.customer_feedback$$, 'evaluations cannot be deleted');
select tests.expect_error($$update public.feedback_history set new_value = 'forged'$$, 'the change log cannot be edited');
select tests.expect_error($$insert into public.feedback_notes (feedback_id, author_id, body) select id, 'aaaaaaaa-0000-4000-8000-000000000001', 'x' from public.customer_feedback$$, 'a note cannot be signed as someone else');
insert into public.feedback_notes (feedback_id, author_id, body) select id, 'bbbbbbbb-0000-4000-8000-000000000002', 'Called the branch manager' from public.customer_feedback;
select tests.ok((select count(*) = 1 from public.feedback_notes), 'admin adds an internal note');
select tests.ok((select count(*) = 1 from public.feedback_assignees()), 'admin sees the assignee list');
commit;

-- ---------- Customer feedback: abuse cases (008) ----------
insert into public.feedback_branches (id, slug, name_ar, name_en, is_default, is_active) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'closed-branch', 'فرع مغلق', 'Closed branch', false, false);
begin;
select tests.as_anon();
select tests.expect_error($$insert into public.customer_feedback (reference, client_token, branch_id, customer_type, visit_date, service_type, rate_speed, rate_quality, rate_staff, rate_reception, rate_punctuality, rate_procedures, price_perception, price_clear, price_fits_quality, overall_satisfaction, recommend, kind, title, details) select 'FB-261216-EEEEE', '55555555-5555-4555-8555-555555555555', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'individual', '2026-12-15', 'x', 5,5,5,5,5,5,'good','yes','yes',5,'yes','praise','Closed branch','Sent to an inactive branch'$$, 'submissions to an inactive branch are rejected');
select tests.expect_error($$insert into public.customer_feedback (reference, client_token, branch_id, assignee_id, customer_type, visit_date, service_type, rate_speed, rate_quality, rate_staff, rate_reception, rate_punctuality, rate_procedures, price_perception, price_clear, price_fits_quality, overall_satisfaction, recommend, kind, title, details) select 'FB-261216-FFFFF', '66666666-6666-4666-8666-666666666666', b.id, 'bbbbbbbb-0000-4000-8000-000000000002', 'individual', '2026-12-15', 'x', 5,5,5,5,5,5,'good','yes','yes',5,'yes','praise','Assign myself','Trying to set an owner on submit' from public.feedback_branches b where b.is_default$$, 'a visitor cannot assign an owner on submit');
select tests.expect_error($$insert into public.customer_feedback (reference, client_token, branch_id, customer_type, visit_date, service_type, rate_speed, rate_quality, rate_staff, rate_reception, rate_punctuality, rate_procedures, price_perception, price_clear, price_fits_quality, overall_satisfaction, recommend, kind, title, details) select 'FB-261216-GGGGG', '77777777-7777-4777-8777-777777777777', b.id, 'individual', '2026-12-15', 'x', 5,5,5,5,5,5,'good','yes','yes',5,'yes','praise','Too long', repeat('a', 2001) from public.feedback_branches b where b.is_default$$, 'details over 2000 characters are rejected');
select tests.expect_error($$insert into public.customer_feedback (reference, client_token, branch_id, customer_type, visit_date, service_type, rate_speed, rate_quality, rate_staff, rate_reception, rate_punctuality, rate_procedures, price_perception, price_clear, price_fits_quality, overall_satisfaction, recommend, kind, title, details) select 'FB-261216-AAAAA', '88888888-8888-4888-8888-888888888888', b.id, 'individual', '2026-12-15', 'Valid service', 5,5,5,5,5,5,'good','yes','yes',5,'yes','praise','Duplicate ref','Reusing an existing reference' from public.feedback_branches b where b.is_default$$, 'reference numbers are unique');
select tests.expect_error($$select 1 from public.feedback_assignees()$$, 'anonymous visitors cannot list admins');
commit;

begin;
select tests.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select tests.ok((select count(*) = 1 from public.feedback_assignees()), 'admin list is the admin accounts only');
select tests.expect_error($$update public.customer_feedback set status = 'deleted_status'$$, 'unknown status values are rejected');
commit;

-- ---------- Feedback settings: threshold (009) ----------
select tests.ok((select complaint_alert_threshold = 3 from public.feedback_settings where id = 1), 'alert threshold defaults to 3');
insert into auth.users (id, email, raw_user_meta_data) values ('dddddddd-0000-4000-8000-000000000004', 'mod@example.test', '{"full_name":"Moderator"}');
insert into public.admin_roles (user_id, role) values ('dddddddd-0000-4000-8000-000000000004', 'moderator');
begin;
select tests.as_anon();
select tests.expect_error($$select 1 from public.feedback_settings$$, 'anonymous visitors cannot read the threshold');
commit;
begin;
select tests.as_user('dddddddd-0000-4000-8000-000000000004');
select tests.expect_error($$select public.feedback_set_alert_threshold(4)$$, 'a moderator cannot change the threshold');
select tests.ok((select complaint_alert_threshold = 3 from public.feedback_settings where id = 1), 'a moderator can read the threshold');
commit;
begin;
select tests.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select tests.expect_error($$update public.feedback_settings set complaint_alert_threshold = 9$$, 'the threshold cannot be written directly, even by a super admin');
select tests.expect_error($$select public.feedback_set_alert_threshold(1)$$, 'thresholds below 2 are rejected');
select tests.expect_error($$select public.feedback_set_alert_threshold(51)$$, 'thresholds above 50 are rejected');
select public.feedback_set_alert_threshold(5);
commit;
select tests.ok((select complaint_alert_threshold = 5 from public.feedback_settings where id = 1), 'a super admin changes the threshold');
select tests.ok((select count(*) = 1 from public.activity_logs where action = 'admin.feedback.threshold_changed' and metadata->>'from' = '3' and metadata->>'to' = '5'), 'the threshold change is in the audit log with old and new values');

\echo 'ALL DATABASE TESTS PASSED'
