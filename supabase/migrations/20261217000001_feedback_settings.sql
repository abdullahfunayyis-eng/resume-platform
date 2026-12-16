-- =====================================================================
-- 009 — Feedback settings: recurring-complaint threshold (super admins edit,
-- every change is written to the audit log by the database itself).
-- Additive only: no existing table or policy is changed.
-- =====================================================================

create table public.feedback_settings (
  id smallint primary key default 1 check (id = 1),
  complaint_alert_threshold smallint not null default 3 check (complaint_alert_threshold between 2 and 50),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
insert into public.feedback_settings (id) values (1) on conflict (id) do nothing;

alter table public.feedback_settings enable row level security;
drop policy if exists "feedback settings: admins read" on public.feedback_settings;
create policy "feedback settings: admins read" on public.feedback_settings
  for select to authenticated using ((select public.is_admin()));

-- No direct writes at all: changes go through the function below.
revoke all on public.feedback_settings from anon, authenticated;
grant select on public.feedback_settings to authenticated;
grant all on public.feedback_settings to service_role;

-- Only a super admin may change the threshold. The old and new values are logged here,
-- in the same transaction, so the audit trail cannot be skipped.
create or replace function public.feedback_set_alert_threshold(p_value int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old int;
begin
  if not public.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_value is null or p_value < 2 or p_value > 50 then
    raise exception 'invalid_threshold' using errcode = '22023';
  end if;
  select s.complaint_alert_threshold into v_old from public.feedback_settings s where s.id = 1 for update;
  update public.feedback_settings
     set complaint_alert_threshold = p_value, updated_at = now(), updated_by = (select auth.uid())
   where id = 1;
  insert into public.activity_logs (user_id, action, entity_type, metadata)
  values ((select auth.uid()), 'admin.feedback.threshold_changed', 'feedback_settings',
          jsonb_build_object('from', v_old, 'to', p_value));
  return p_value;
end;
$$;

revoke all on function public.feedback_set_alert_threshold(int) from public, anon;
grant execute on function public.feedback_set_alert_threshold(int) to authenticated;
