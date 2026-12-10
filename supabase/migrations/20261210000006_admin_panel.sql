-- =====================================================================
-- 006 — Admin panel functions
-- Admins see ACCOUNT data and COUNTS only — never resume, letter or job-ad
-- content. Every function checks the caller's role itself (SECURITY DEFINER
-- with an explicit is_admin()/is_super_admin() guard).
-- =====================================================================

-- ---------- Users list: account facts + counts ----------
create or replace function public.admin_list_users(p_search text default '', p_limit int default 25, p_offset int default 0)
returns table (
  id uuid,
  email text,
  full_name text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  email_confirmed boolean,
  banned boolean,
  role public.admin_role,
  resumes bigint,
  analyses bigint,
  letters bigint,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text := nullif(trim(coalesce(p_search, '')), '');
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select
    u.id,
    u.email::text,
    p.full_name,
    u.created_at,
    u.last_sign_in_at,
    u.email_confirmed_at is not null,
    coalesce(u.banned_until > now(), false),
    ar.role,
    (select count(*) from public.resumes r where r.user_id = u.id),
    (select count(*) from public.ats_analyses a where a.user_id = u.id),
    (select count(*) from public.cover_letters c where c.user_id = u.id),
    count(*) over ()
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.admin_roles ar on ar.user_id = u.id
  where q is null
     or u.email ilike '%' || q || '%'
     or p.full_name ilike '%' || q || '%'
  order by u.created_at desc
  limit greatest(1, least(coalesce(p_limit, 25), 100))
  offset greatest(0, coalesce(p_offset, 0));
end;
$$;

-- ---------- Daily series for the overview chart ----------
create or replace function public.admin_daily(p_days int default 30)
returns table (day date, users bigint, resumes bigint, analyses bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  n int := greatest(1, least(coalesce(p_days, 30), 180));
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  with days as (
    select generate_series((now() at time zone 'Asia/Riyadh')::date - (n - 1), (now() at time zone 'Asia/Riyadh')::date, interval '1 day')::date as d
  )
  select
    days.d,
    (select count(*) from public.profiles x where (x.created_at at time zone 'Asia/Riyadh')::date = days.d),
    (select count(*) from public.resumes x where (x.created_at at time zone 'Asia/Riyadh')::date = days.d),
    (select count(*) from public.ats_analyses x where (x.created_at at time zone 'Asia/Riyadh')::date = days.d)
  from days
  order by days.d;
end;
$$;

-- ---------- Feature usage (event names only) ----------
create or replace function public.admin_events(p_days int default 30)
returns table (action text, total bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select l.action, count(*)
  from public.activity_logs l
  where l.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)))
    and l.action not like 'admin.%'
  group by l.action
  order by count(*) desc
  limit 40;
end;
$$;

-- ---------- Roles: super admins grant/revoke by e-mail ----------
create or replace function public.admin_grant_role(p_email text, p_role public.admin_role)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid;
begin
  if not public.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select u.id into target from auth.users u where lower(u.email) = lower(trim(p_email));
  if target is null then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;
  insert into public.admin_roles (user_id, role, granted_by)
  values (target, p_role, auth.uid())
  on conflict (user_id) do update set role = excluded.role, granted_by = excluded.granted_by;
  insert into public.activity_logs (user_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'admin.role.granted', 'user', target, jsonb_build_object('role', p_role));
  return target;
end;
$$;

create or replace function public.admin_revoke_role(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'cannot_revoke_self' using errcode = '42501';
  end if;
  delete from public.admin_roles where user_id = p_user;
  insert into public.activity_logs (user_id, action, entity_type, entity_id)
  values (auth.uid(), 'admin.role.revoked', 'user', p_user);
end;
$$;

-- ---------- Recent errors (no content: action, entity type, time) ----------
create or replace function public.admin_recent_errors(p_limit int default 30)
returns table (created_at timestamptz, action text, entity_type text, code text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select l.created_at, l.action, l.entity_type, l.metadata ->> 'code'
  from public.activity_logs l
  where l.level = 'error'
  order by l.created_at desc
  limit greatest(1, least(coalesce(p_limit, 30), 100));
end;
$$;

-- ---------- Admin audit trail: who did what, when ----------
create or replace function public.admin_audit(p_limit int default 50)
returns table (created_at timestamptz, actor_email text, action text, target_email text, metadata jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select l.created_at, a.email::text, l.action, t.email::text, l.metadata
  from public.activity_logs l
  left join auth.users a on a.id = l.user_id
  left join auth.users t on t.id = l.entity_id
  where l.action like 'admin.%'
  order by l.created_at desc
  limit greatest(1, least(coalesce(p_limit, 50), 200));
end;
$$;

-- Admin actions are written through these functions or by admins on their own
-- behalf; ordinary users must not be able to forge "admin.*" audit entries.
drop policy if exists "activity_logs: insert own" on public.activity_logs;
create policy "activity_logs: insert own" on public.activity_logs
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (action not like 'admin.%' or (select public.is_admin())));

revoke all on function
  public.admin_list_users(text, int, int), public.admin_daily(int), public.admin_events(int),
  public.admin_grant_role(text, public.admin_role), public.admin_revoke_role(uuid),
  public.admin_recent_errors(int), public.admin_audit(int)
from public, anon;
grant execute on function
  public.admin_list_users(text, int, int), public.admin_daily(int), public.admin_events(int),
  public.admin_grant_role(text, public.admin_role), public.admin_revoke_role(uuid),
  public.admin_recent_errors(int), public.admin_audit(int)
to authenticated;
