-- =====================================================================
-- ATS Resume Platform — core schema
-- 18 tables, relations, indexes and timestamp triggers.
-- RLS policies live in the next migration.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Enum types ----------
create type public.app_locale as enum ('ar', 'en');
create type public.admin_role as enum ('super_admin', 'admin', 'moderator');
create type public.skill_category as enum ('soft', 'technical', 'professional');
create type public.language_level as enum ('native', 'fluent', 'advanced', 'intermediate', 'basic');
create type public.template_category as enum (
  'administrative', 'accounting', 'human_resources', 'fresh_graduate',
  'technical', 'general_professional', 'academic', 'multi_experience'
);
create type public.analysis_source as enum ('upload', 'builder');
create type public.ai_request_status as enum ('success', 'error', 'fallback_local', 'rate_limited');
create type public.log_level as enum ('info', 'warning', 'error');

-- ---------- Helpers ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =====================================================================
-- 1. profiles — one row per auth user
-- =====================================================================
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  preferred_locale public.app_locale not null default 'ar',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- 18. user_settings
-- =====================================================================
create table public.user_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  locale public.app_locale not null default 'ar',
  autosave boolean not null default true,
  -- explicit opt-in before sending resume content to an external AI provider
  ai_processing_consent boolean not null default false,
  ai_consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- 16. admin_roles
-- =====================================================================
create table public.admin_roles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  role public.admin_role not null,
  granted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- 10. resume_templates
-- =====================================================================
create table public.resume_templates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  category public.template_category not null,
  name_ar text not null,
  name_en text not null,
  description_ar text,
  description_en text,
  -- rendering options (accent colour, heading style, default section order …)
  config jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- 2. resumes
-- =====================================================================
create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default 'Untitled' check (char_length(title) between 1 and 120),
  locale public.app_locale not null default 'ar',
  template_id uuid references public.resume_templates (id) on delete set null,
  target_job_title text check (char_length(target_job_title) <= 150),
  professional_summary text check (char_length(professional_summary) <= 3000),
  career_field text check (char_length(career_field) <= 120),
  years_of_experience numeric(4,1) check (years_of_experience between 0 and 60),
  section_order text[] not null default array[
    'summary','experience','education','skills','certifications','languages','projects'
  ],
  -- parent resume when this is a job-tailored copy
  tailored_from uuid references public.resumes (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resumes_user_updated_idx on public.resumes (user_id, updated_at desc);

-- =====================================================================
-- 3. resume_personal_info (1:1 with resumes)
-- =====================================================================
create table public.resume_personal_info (
  resume_id uuid primary key references public.resumes (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 40),
  city text check (char_length(city) <= 80),
  country text check (char_length(country) <= 80),
  linkedin_url text check (char_length(linkedin_url) <= 300),
  portfolio_url text check (char_length(portfolio_url) <= 300),
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- 4–9. repeatable resume sections (ordered by position)
-- =====================================================================
create table public.resume_experience (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes (id) on delete cascade,
  position int not null default 0,
  company text not null check (char_length(company) <= 150),
  job_title text not null check (char_length(job_title) <= 150),
  location text check (char_length(location) <= 120),
  start_date date,
  end_date date,
  is_current boolean not null default false,
  responsibilities text check (char_length(responsibilities) <= 5000),
  achievements text check (char_length(achievements) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint experience_dates_ok check (end_date is null or start_date is null or end_date >= start_date)
);
create index resume_experience_resume_idx on public.resume_experience (resume_id, position);

create table public.resume_education (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes (id) on delete cascade,
  position int not null default 0,
  institution text not null check (char_length(institution) <= 150),
  major text check (char_length(major) <= 150),
  degree text check (char_length(degree) <= 100),
  graduation_year int check (graduation_year between 1950 and 2100),
  details text check (char_length(details) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resume_education_resume_idx on public.resume_education (resume_id, position);

create table public.resume_skills (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes (id) on delete cascade,
  position int not null default 0,
  name text not null check (char_length(name) <= 80),
  category public.skill_category not null default 'professional',
  created_at timestamptz not null default now()
);
create index resume_skills_resume_idx on public.resume_skills (resume_id, position);

create table public.resume_certifications (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes (id) on delete cascade,
  position int not null default 0,
  name text not null check (char_length(name) <= 200),
  issuer text check (char_length(issuer) <= 150),
  issued_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resume_certifications_resume_idx on public.resume_certifications (resume_id, position);

create table public.resume_languages (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes (id) on delete cascade,
  position int not null default 0,
  language text not null check (char_length(language) <= 60),
  proficiency public.language_level not null default 'intermediate',
  created_at timestamptz not null default now()
);
create index resume_languages_resume_idx on public.resume_languages (resume_id, position);

create table public.resume_projects (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes (id) on delete cascade,
  position int not null default 0,
  name text not null check (char_length(name) <= 150),
  role text check (char_length(role) <= 120),
  description text check (char_length(description) <= 3000),
  url text check (char_length(url) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resume_projects_resume_idx on public.resume_projects (resume_id, position);

-- =====================================================================
-- 13. job_descriptions
-- =====================================================================
create table public.job_descriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text check (char_length(title) <= 150),
  company text check (char_length(company) <= 150),
  content text not null check (char_length(content) between 20 and 20000),
  locale public.app_locale,
  created_at timestamptz not null default now()
);
create index job_descriptions_user_idx on public.job_descriptions (user_id, created_at desc);

-- =====================================================================
-- 11. ats_analyses — the report; uploaded file content is NOT stored
-- =====================================================================
create table public.ats_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  resume_id uuid references public.resumes (id) on delete set null,
  job_description_id uuid references public.job_descriptions (id) on delete set null,
  source public.analysis_source not null,
  file_name text check (char_length(file_name) <= 255),
  score smallint not null check (score between 0 and 100),
  -- per-criterion scores with weights and explanations
  breakdown jsonb not null default '{}'::jsonb,
  strengths jsonb not null default '[]'::jsonb,
  weaknesses jsonb not null default '[]'::jsonb,
  recommendations jsonb not null default '[]'::jsonb,
  engine_version text not null,
  created_at timestamptz not null default now()
);
create index ats_analyses_user_idx on public.ats_analyses (user_id, created_at desc);
create index ats_analyses_resume_idx on public.ats_analyses (resume_id);

-- =====================================================================
-- 12. ats_keywords
-- =====================================================================
create table public.ats_keywords (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references public.ats_analyses (id) on delete cascade,
  keyword text not null check (char_length(keyword) <= 120),
  category text not null default 'general' check (char_length(category) <= 40),
  found boolean not null,
  weight real not null default 1 check (weight >= 0)
);
create index ats_keywords_analysis_idx on public.ats_keywords (analysis_id);

-- =====================================================================
-- 14. cover_letters
-- =====================================================================
create table public.cover_letters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  resume_id uuid references public.resumes (id) on delete set null,
  job_description_id uuid references public.job_descriptions (id) on delete set null,
  title text not null default 'Cover letter' check (char_length(title) <= 150),
  content text not null default '' check (char_length(content) <= 10000),
  locale public.app_locale not null default 'ar',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cover_letters_user_idx on public.cover_letters (user_id, updated_at desc);

-- =====================================================================
-- 15. ai_requests — usage metering only; prompts/outputs are NOT stored
-- =====================================================================
create table public.ai_requests (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  feature text not null check (char_length(feature) <= 60),
  provider text not null check (char_length(provider) <= 40),
  model text check (char_length(model) <= 80),
  status public.ai_request_status not null,
  input_tokens int check (input_tokens >= 0),
  output_tokens int check (output_tokens >= 0),
  latency_ms int check (latency_ms >= 0),
  error_code text check (char_length(error_code) <= 80),
  created_at timestamptz not null default now()
);
create index ai_requests_created_idx on public.ai_requests (created_at desc);
create index ai_requests_user_created_idx on public.ai_requests (user_id, created_at desc);

-- =====================================================================
-- 17. activity_logs — events and errors; never resume content
-- =====================================================================
create table public.activity_logs (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  level public.log_level not null default 'info',
  action text not null check (char_length(action) <= 80),
  entity_type text check (char_length(entity_type) <= 40),
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index activity_logs_created_idx on public.activity_logs (created_at desc);
create index activity_logs_level_idx on public.activity_logs (level, created_at desc);
create index activity_logs_action_idx on public.activity_logs (action, created_at desc);

-- ---------- updated_at triggers ----------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','user_settings','resume_templates','resumes','resume_personal_info',
    'resume_experience','resume_education','resume_certifications','resume_projects','cover_letters'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t
    );
  end loop;
end $$;

-- Touch the parent resume whenever a section changes (dashboard "last edited").
create or replace function public.touch_parent_resume()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.resumes set updated_at = now()
  where id = coalesce(new.resume_id, old.resume_id);
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'resume_personal_info','resume_experience','resume_education','resume_skills',
    'resume_certifications','resume_languages','resume_projects'
  ] loop
    execute format(
      'create trigger touch_parent after insert or update or delete on public.%I for each row execute function public.touch_parent_resume()', t
    );
  end loop;
end $$;

-- ---------- New user bootstrap ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_locale public.app_locale := case
    when new.raw_user_meta_data ->> 'locale' = 'en' then 'en'::public.app_locale
    else 'ar'::public.app_locale end;
begin
  insert into public.profiles (id, full_name, preferred_locale)
  values (new.id, left(new.raw_user_meta_data ->> 'full_name', 120), v_locale);
  insert into public.user_settings (user_id, locale) values (new.id, v_locale);
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
