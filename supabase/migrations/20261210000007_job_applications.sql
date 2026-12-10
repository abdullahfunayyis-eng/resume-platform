-- =====================================================================
-- 007 — Job application tracker
-- Each user keeps their own list of applications: company, role, status,
-- dates and follow-up, optionally linked to the resume, cover letter and
-- ATS analysis used. A status history powers the timeline.
-- =====================================================================

create type public.application_status as enum ('saved', 'applied', 'interview', 'offer', 'rejected', 'withdrawn');

create table public.job_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  company text not null check (char_length(company) between 1 and 150),
  job_title text not null check (char_length(job_title) between 1 and 150),
  job_url text check (char_length(job_url) <= 500),
  location text check (char_length(location) <= 120),
  status public.application_status not null default 'saved',
  applied_on date,
  follow_up_on date,
  next_step text check (char_length(next_step) <= 200),
  notes text check (char_length(notes) <= 5000),
  resume_id uuid references public.resumes (id) on delete set null,
  cover_letter_id uuid references public.cover_letters (id) on delete set null,
  analysis_id uuid references public.ats_analyses (id) on delete set null,
  job_description_id uuid references public.job_descriptions (id) on delete set null,
  status_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index job_applications_user_idx on public.job_applications (user_id, updated_at desc);
create index job_applications_follow_up_idx on public.job_applications (user_id, follow_up_on) where follow_up_on is not null;

create table public.job_application_events (
  id bigint generated always as identity primary key,
  application_id uuid not null references public.job_applications (id) on delete cascade,
  status public.application_status not null,
  created_at timestamptz not null default now()
);
create index job_application_events_app_idx on public.job_application_events (application_id, created_at);

create trigger set_updated_at before update on public.job_applications
  for each row execute function public.set_updated_at();

-- Record every status (the first one on insert, then each change).
create or replace function public.log_application_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    new.status_changed_at := now();
    if tg_op = 'UPDATE' then
      insert into public.job_application_events (application_id, status) values (new.id, new.status);
    end if;
  end if;
  return new;
end;
$$;
create or replace function public.log_application_first_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.job_application_events (application_id, status) values (new.id, new.status);
  return new;
end;
$$;
create trigger log_status before insert or update of status on public.job_applications
  for each row execute function public.log_application_status();
create trigger log_first_status after insert on public.job_applications
  for each row execute function public.log_application_first_status();

-- ---------- RLS: owner only ----------
alter table public.job_applications enable row level security;
alter table public.job_application_events enable row level security;

create policy "job_applications: owner select" on public.job_applications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "job_applications: owner insert" on public.job_applications for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "job_applications: owner update" on public.job_applications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "job_applications: owner delete" on public.job_applications for delete to authenticated
  using (user_id = (select auth.uid()));

-- Links must point to the user's own records (FKs are checked without RLS).
create or replace function public.owns_cover_letter(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cover_letters where id = p_id and user_id = (select auth.uid()));
$$;
revoke all on function public.owns_cover_letter(uuid) from public, anon;
grant execute on function public.owns_cover_letter(uuid) to authenticated;

create policy "job_applications: links must be own" on public.job_applications
  as restrictive for all to authenticated
  using (true)
  with check (
    (resume_id is null or (select public.owns_resume(resume_id)))
    and (cover_letter_id is null or (select public.owns_cover_letter(cover_letter_id)))
    and (analysis_id is null or (select public.owns_analysis(analysis_id)))
    and (job_description_id is null or (select public.owns_job_description(job_description_id)))
  );

create policy "job_application_events: owner select" on public.job_application_events for select to authenticated
  using (exists (select 1 from public.job_applications a where a.id = application_id and a.user_id = (select auth.uid())));

grant select, insert, update, delete on public.job_applications to authenticated;
grant select on public.job_application_events to authenticated;
grant all on public.job_applications, public.job_application_events to service_role;

-- ---------- Data export includes applications ----------
create or replace function public.export_my_data()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = (select auth.uid())),
    'settings', (select to_jsonb(s) from public.user_settings s where s.user_id = (select auth.uid())),
    'resumes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'resume', to_jsonb(r),
        'personal_info', (select to_jsonb(pi) from public.resume_personal_info pi where pi.resume_id = r.id),
        'experience', (select coalesce(jsonb_agg(to_jsonb(x) order by x.position), '[]') from public.resume_experience x where x.resume_id = r.id),
        'education', (select coalesce(jsonb_agg(to_jsonb(x) order by x.position), '[]') from public.resume_education x where x.resume_id = r.id),
        'skills', (select coalesce(jsonb_agg(to_jsonb(x) order by x.position), '[]') from public.resume_skills x where x.resume_id = r.id),
        'certifications', (select coalesce(jsonb_agg(to_jsonb(x) order by x.position), '[]') from public.resume_certifications x where x.resume_id = r.id),
        'languages', (select coalesce(jsonb_agg(to_jsonb(x) order by x.position), '[]') from public.resume_languages x where x.resume_id = r.id),
        'projects', (select coalesce(jsonb_agg(to_jsonb(x) order by x.position), '[]') from public.resume_projects x where x.resume_id = r.id)
      )) from public.resumes r where r.user_id = (select auth.uid())), '[]'),
    'job_descriptions', coalesce((select jsonb_agg(to_jsonb(j)) from public.job_descriptions j where j.user_id = (select auth.uid())), '[]'),
    'ats_analyses', coalesce((select jsonb_agg(to_jsonb(a) || jsonb_build_object(
        'keywords', (select coalesce(jsonb_agg(to_jsonb(k)), '[]') from public.ats_keywords k where k.analysis_id = a.id)))
      from public.ats_analyses a where a.user_id = (select auth.uid())), '[]'),
    'cover_letters', coalesce((select jsonb_agg(to_jsonb(c)) from public.cover_letters c where c.user_id = (select auth.uid())), '[]'),
    'job_applications', coalesce((select jsonb_agg(to_jsonb(a) || jsonb_build_object(
        'history', (select coalesce(jsonb_agg(jsonb_build_object('status', e.status, 'at', e.created_at) order by e.created_at), '[]')
                    from public.job_application_events e where e.application_id = a.id)))
      from public.job_applications a where a.user_id = (select auth.uid())), '[]')
  );
$$;

-- ---------- Admin overview counts applications (count only) ----------
create or replace function public.admin_stats(p_days int default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365)));
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'total_users',       (select count(*) from public.profiles),
    'new_users',         (select count(*) from public.profiles where created_at >= since),
    'total_resumes',     (select count(*) from public.resumes),
    'new_resumes',       (select count(*) from public.resumes where created_at >= since),
    'total_analyses',    (select count(*) from public.ats_analyses),
    'new_analyses',      (select count(*) from public.ats_analyses where created_at >= since),
    'cover_letters',     (select count(*) from public.cover_letters),
    'applications',      (select count(*) from public.job_applications),
    'ai_requests',       (select count(*) from public.ai_requests where created_at >= since),
    'ai_tokens',         (select coalesce(sum(coalesce(input_tokens,0) + coalesce(output_tokens,0)),0)
                            from public.ai_requests where created_at >= since),
    'errors',            (select count(*) from public.activity_logs where level = 'error' and created_at >= since),
    'period_days',       greatest(1, least(p_days, 365))
  );
end;
$$;
