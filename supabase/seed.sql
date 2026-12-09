-- =====================================================================
-- LOCAL DEVELOPMENT ONLY — demo data loaded by `supabase db reset`.
-- Never run this against production.
-- Demo login: demo@example.test / DemoPass!2026   (local only)
-- =====================================================================
do $$
declare
  v_user uuid := '00000000-0000-4000-8000-000000000001';
  v_resume uuid := '00000000-0000-4000-8000-0000000000a1';
begin
  if exists (select 1 from auth.users where id = v_user) then return; end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated',
    'demo@example.test', extensions.crypt('DemoPass!2026', extensions.gen_salt('bf')),
    now(), '{"provider":"email","providers":["email"]}', '{"full_name":"مستخدم تجريبي","locale":"ar"}',
    now(), now());

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at)
  values (gen_random_uuid(), v_user, v_user::text,
    jsonb_build_object('sub', v_user::text, 'email', 'demo@example.test'), 'email', now(), now());

  insert into public.resumes (id, user_id, title, locale, template_id, target_job_title,
    professional_summary, career_field, years_of_experience)
  values (v_resume, v_user, 'سيرة تجريبية - محاسب', 'ar',
    (select id from public.resume_templates where slug = 'accounting'),
    'محاسب أول', 'محاسب بخبرة في إعداد القوائم المالية والإقفال الشهري وضريبة القيمة المضافة.',
    'المحاسبة والمالية', 5);

  insert into public.resume_personal_info (resume_id, full_name, email, phone, city, country)
  values (v_resume, 'مستخدم تجريبي', 'demo@example.test', '+966500000000', 'الرياض', 'السعودية');

  insert into public.resume_experience (resume_id, position, company, job_title, start_date, is_current, responsibilities)
  values (v_resume, 0, 'شركة تجريبية', 'محاسب', '2021-01-01', true,
    'إعداد القيود اليومية والتسويات البنكية والإقرارات الضريبية.');

  insert into public.resume_education (resume_id, position, institution, major, degree, graduation_year)
  values (v_resume, 0, 'جامعة تجريبية', 'محاسبة', 'بكالوريوس', 2019);

  insert into public.resume_skills (resume_id, position, name, category) values
    (v_resume, 0, 'Excel', 'technical'),
    (v_resume, 1, 'ضريبة القيمة المضافة', 'professional'),
    (v_resume, 2, 'العمل ضمن فريق', 'soft');

  insert into public.resume_languages (resume_id, position, language, proficiency) values
    (v_resume, 0, 'العربية', 'native'),
    (v_resume, 1, 'الإنجليزية', 'advanced');
end $$;
