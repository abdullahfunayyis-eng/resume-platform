-- =====================================================================
-- Row Level Security: every user sees and edits only their own data.
-- Admins get aggregate statistics through functions, not raw resume content.
-- =====================================================================

-- ---------- Authorisation helpers (security definer, fixed search_path) ----------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_roles where user_id = (select auth.uid()));
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_roles
    where user_id = (select auth.uid()) and role = 'super_admin'
  );
$$;

create or replace function public.owns_resume(p_resume_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.resumes where id = p_resume_id and user_id = (select auth.uid())
  );
$$;

create or replace function public.owns_analysis(p_analysis_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ats_analyses where id = p_analysis_id and user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin(), public.is_super_admin(),
  public.owns_resume(uuid), public.owns_analysis(uuid) from public, anon;
grant execute on function public.is_admin(), public.is_super_admin(),
  public.owns_resume(uuid), public.owns_analysis(uuid) to authenticated;
-- is_admin() is referenced by the public templates policy; for anon it is always false.
grant execute on function public.is_admin() to anon;

-- ---------- Enable RLS everywhere ----------
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.admin_roles enable row level security;
alter table public.resume_templates enable row level security;
alter table public.resumes enable row level security;
alter table public.resume_personal_info enable row level security;
alter table public.resume_experience enable row level security;
alter table public.resume_education enable row level security;
alter table public.resume_skills enable row level security;
alter table public.resume_certifications enable row level security;
alter table public.resume_languages enable row level security;
alter table public.resume_projects enable row level security;
alter table public.job_descriptions enable row level security;
alter table public.ats_analyses enable row level security;
alter table public.ats_keywords enable row level security;
alter table public.cover_letters enable row level security;
alter table public.ai_requests enable row level security;
alter table public.activity_logs enable row level security;

-- ---------- profiles (rows are created by the auth trigger) ----------
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------- user_settings ----------
create policy "settings: read own" on public.user_settings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "settings: update own" on public.user_settings
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- admin_roles: users can see their own role; only super admins manage ----------
create policy "admin_roles: read own or as admin" on public.admin_roles
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "admin_roles: super admin insert" on public.admin_roles
  for insert to authenticated with check ((select public.is_super_admin()));
create policy "admin_roles: super admin update" on public.admin_roles
  for update to authenticated using ((select public.is_super_admin())) with check ((select public.is_super_admin()));
create policy "admin_roles: super admin delete" on public.admin_roles
  for delete to authenticated using ((select public.is_super_admin()) and user_id <> (select auth.uid()));

-- ---------- resume_templates: public read of active ones, admins manage ----------
create policy "templates: public read active" on public.resume_templates
  for select to anon, authenticated using (is_active or (select public.is_admin()));
create policy "templates: admin insert" on public.resume_templates
  for insert to authenticated with check ((select public.is_admin()));
create policy "templates: admin update" on public.resume_templates
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "templates: admin delete" on public.resume_templates
  for delete to authenticated using ((select public.is_super_admin()));

-- ---------- Tables owned directly through user_id ----------
do $$
declare t text;
begin
  foreach t in array array['resumes','job_descriptions','ats_analyses','cover_letters'] loop
    execute format($f$
      create policy "%1$s: owner select" on public.%1$I for select to authenticated
        using (user_id = (select auth.uid()));
      create policy "%1$s: owner insert" on public.%1$I for insert to authenticated
        with check (user_id = (select auth.uid()));
      create policy "%1$s: owner update" on public.%1$I for update to authenticated
        using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
      create policy "%1$s: owner delete" on public.%1$I for delete to authenticated
        using (user_id = (select auth.uid()));
    $f$, t);
  end loop;
end $$;

-- ---------- Resume child sections: owned through the parent resume ----------
do $$
declare t text;
begin
  foreach t in array array[
    'resume_personal_info','resume_experience','resume_education','resume_skills',
    'resume_certifications','resume_languages','resume_projects'
  ] loop
    execute format($f$
      create policy "%1$s: owner select" on public.%1$I for select to authenticated
        using ((select public.owns_resume(resume_id)));
      create policy "%1$s: owner insert" on public.%1$I for insert to authenticated
        with check ((select public.owns_resume(resume_id)));
      create policy "%1$s: owner update" on public.%1$I for update to authenticated
        using ((select public.owns_resume(resume_id))) with check ((select public.owns_resume(resume_id)));
      create policy "%1$s: owner delete" on public.%1$I for delete to authenticated
        using ((select public.owns_resume(resume_id)));
    $f$, t);
  end loop;
end $$;

-- ---------- ats_keywords: owned through the analysis ----------
create policy "ats_keywords: owner select" on public.ats_keywords
  for select to authenticated using ((select public.owns_analysis(analysis_id)));
create policy "ats_keywords: owner insert" on public.ats_keywords
  for insert to authenticated with check ((select public.owns_analysis(analysis_id)));
create policy "ats_keywords: owner delete" on public.ats_keywords
  for delete to authenticated using ((select public.owns_analysis(analysis_id)));

-- ---------- ai_requests & activity_logs: write own, read own / admins ----------
create policy "ai_requests: insert own" on public.ai_requests
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "ai_requests: read own or admin" on public.ai_requests
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "activity_logs: insert own" on public.activity_logs
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "activity_logs: admin read" on public.activity_logs
  for select to authenticated using ((select public.is_admin()));

-- ---------- Admin statistics (counts only, no personal content) ----------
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
    'ai_requests',       (select count(*) from public.ai_requests where created_at >= since),
    'ai_tokens',         (select coalesce(sum(coalesce(input_tokens,0) + coalesce(output_tokens,0)),0)
                            from public.ai_requests where created_at >= since),
    'errors',            (select count(*) from public.activity_logs where level = 'error' and created_at >= since),
    'period_days',       greatest(1, least(p_days, 365))
  );
end;
$$;
revoke all on function public.admin_stats(int) from public, anon;
grant execute on function public.admin_stats(int) to authenticated;

-- ---------- Data portability: export everything the user owns ----------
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
    'cover_letters', coalesce((select jsonb_agg(to_jsonb(c)) from public.cover_letters c where c.user_id = (select auth.uid())), '[]')
  );
$$;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

-- ---------- Cross-reference guards ----------
-- Foreign keys are checked without RLS, so make sure users can only link
-- records to resumes / job descriptions they own.
create or replace function public.owns_job_description(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.job_descriptions where id = p_id and user_id = (select auth.uid()));
$$;
revoke all on function public.owns_job_description(uuid) from public, anon;
grant execute on function public.owns_job_description(uuid) to authenticated;

create policy "resumes: tailored_from must be own" on public.resumes
  as restrictive for insert to authenticated
  with check (tailored_from is null or (select public.owns_resume(tailored_from)));
create policy "resumes: tailored_from must be own (update)" on public.resumes
  as restrictive for update to authenticated
  with check (tailored_from is null or (select public.owns_resume(tailored_from)));

do $$
declare t text;
begin
  foreach t in array array['ats_analyses','cover_letters'] loop
    execute format($f$
      create policy "%1$s: refs must be own" on public.%1$I as restrictive for insert to authenticated
        with check ((resume_id is null or (select public.owns_resume(resume_id)))
          and (job_description_id is null or (select public.owns_job_description(job_description_id))));
      create policy "%1$s: refs must be own (update)" on public.%1$I as restrictive for update to authenticated
        with check ((resume_id is null or (select public.owns_resume(resume_id)))
          and (job_description_id is null or (select public.owns_job_description(job_description_id))));
    $f$, t);
  end loop;
end $$;
