-- =====================================================================
-- 1) save_resume_document: saves a whole resume (all sections) atomically.
--    SECURITY INVOKER, so every statement is still checked by RLS.
-- 2) contact_messages: messages from the public contact form.
-- =====================================================================

create or replace function public.save_resume_document(p_resume_id uuid, p_doc jsonb)
returns timestamptz
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_updated timestamptz;
  v_years text := nullif(p_doc ->> 'years_of_experience', '');
begin
  update public.resumes set
    title = left(coalesce(nullif(btrim(p_doc ->> 'title'), ''), title), 120),
    locale = coalesce(nullif(p_doc ->> 'locale', '')::public.app_locale, locale),
    template_id = nullif(p_doc ->> 'template_id', '')::uuid,
    target_job_title = nullif(p_doc ->> 'target_job_title', ''),
    professional_summary = nullif(p_doc ->> 'professional_summary', ''),
    career_field = nullif(p_doc ->> 'career_field', ''),
    years_of_experience = v_years::numeric,
    section_order = coalesce(
      (select array_agg(s order by o) from jsonb_array_elements_text(p_doc -> 'section_order') with ordinality as t(s, o)),
      section_order)
  where id = p_resume_id
  returning updated_at into v_updated;

  if not found then
    raise exception 'resume not found' using errcode = 'P0002';
  end if;

  insert into public.resume_personal_info as pi
    (resume_id, full_name, email, phone, city, country, linkedin_url, portfolio_url)
  values (
    p_resume_id,
    nullif(p_doc #>> '{personal,full_name}', ''),
    nullif(p_doc #>> '{personal,email}', ''),
    nullif(p_doc #>> '{personal,phone}', ''),
    nullif(p_doc #>> '{personal,city}', ''),
    nullif(p_doc #>> '{personal,country}', ''),
    nullif(p_doc #>> '{personal,linkedin_url}', ''),
    nullif(p_doc #>> '{personal,portfolio_url}', ''))
  on conflict (resume_id) do update set
    full_name = excluded.full_name, email = excluded.email, phone = excluded.phone,
    city = excluded.city, country = excluded.country,
    linkedin_url = excluded.linkedin_url, portfolio_url = excluded.portfolio_url;

  -- Repeatable sections: replace with the submitted list (order = array order).
  delete from public.resume_experience where resume_id = p_resume_id;
  insert into public.resume_experience
    (resume_id, position, company, job_title, location, start_date, end_date, is_current, responsibilities, achievements)
  select p_resume_id, (o - 1)::int,
    coalesce(e ->> 'company', ''), coalesce(e ->> 'job_title', ''), nullif(e ->> 'location', ''),
    nullif(e ->> 'start_date', '')::date,
    case when coalesce((e ->> 'is_current')::boolean, false) then null else nullif(e ->> 'end_date', '')::date end,
    coalesce((e ->> 'is_current')::boolean, false),
    nullif(e ->> 'responsibilities', ''), nullif(e ->> 'achievements', '')
  from jsonb_array_elements(coalesce(p_doc -> 'experience', '[]'::jsonb)) with ordinality as t(e, o);

  delete from public.resume_education where resume_id = p_resume_id;
  insert into public.resume_education (resume_id, position, institution, major, degree, graduation_year, details)
  select p_resume_id, (o - 1)::int, coalesce(e ->> 'institution', ''), nullif(e ->> 'major', ''),
    nullif(e ->> 'degree', ''), nullif(e ->> 'graduation_year', '')::int, nullif(e ->> 'details', '')
  from jsonb_array_elements(coalesce(p_doc -> 'education', '[]'::jsonb)) with ordinality as t(e, o);

  delete from public.resume_skills where resume_id = p_resume_id;
  insert into public.resume_skills (resume_id, position, name, category)
  select p_resume_id, (o - 1)::int, e ->> 'name',
    coalesce(nullif(e ->> 'category', ''), 'professional')::public.skill_category
  from jsonb_array_elements(coalesce(p_doc -> 'skills', '[]'::jsonb)) with ordinality as t(e, o)
  where nullif(btrim(e ->> 'name'), '') is not null;

  delete from public.resume_certifications where resume_id = p_resume_id;
  insert into public.resume_certifications (resume_id, position, name, issuer, issued_on)
  select p_resume_id, (o - 1)::int, coalesce(e ->> 'name', ''), nullif(e ->> 'issuer', ''), nullif(e ->> 'issued_on', '')::date
  from jsonb_array_elements(coalesce(p_doc -> 'certifications', '[]'::jsonb)) with ordinality as t(e, o);

  delete from public.resume_languages where resume_id = p_resume_id;
  insert into public.resume_languages (resume_id, position, language, proficiency)
  select p_resume_id, (o - 1)::int, coalesce(e ->> 'language', ''),
    coalesce(nullif(e ->> 'proficiency', ''), 'intermediate')::public.language_level
  from jsonb_array_elements(coalesce(p_doc -> 'languages', '[]'::jsonb)) with ordinality as t(e, o);

  delete from public.resume_projects where resume_id = p_resume_id;
  insert into public.resume_projects (resume_id, position, name, role, description, url)
  select p_resume_id, (o - 1)::int, coalesce(e ->> 'name', ''), nullif(e ->> 'role', ''),
    nullif(e ->> 'description', ''), nullif(e ->> 'url', '')
  from jsonb_array_elements(coalesce(p_doc -> 'projects', '[]'::jsonb)) with ordinality as t(e, o);

  return v_updated;
end;
$$;

revoke all on function public.save_resume_document(uuid, jsonb) from public, anon;
grant execute on function public.save_resume_document(uuid, jsonb) to authenticated;

-- ---------- Contact messages ----------
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) between 3 and 254),
  subject text check (char_length(subject) <= 150),
  message text not null check (char_length(message) between 10 and 5000),
  locale public.app_locale not null default 'ar',
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
create index contact_messages_created_idx on public.contact_messages (created_at desc);

alter table public.contact_messages enable row level security;

-- Anyone can send a message; a signed-in user can only attach their own id.
create policy "contact: anyone can send" on public.contact_messages
  for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
create policy "contact: admins read" on public.contact_messages
  for select to authenticated using ((select public.is_admin()));
create policy "contact: admins update" on public.contact_messages
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

grant insert on public.contact_messages to anon, authenticated;
grant select, update on public.contact_messages to authenticated;
grant all on public.contact_messages to service_role;
