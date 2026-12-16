# Migration 009: feedback settings (manual application runbook)

File: `supabase/migrations/20261217000001_feedback_settings.sql`

**Status: NOT applied to production yet.** This migration is complete only after every step below has been run and its check has returned the expected result on the production project. Do not mark it done before that.

## What it changes (additive only)

- New table `public.feedback_settings` (one row, `id = 1`, threshold default 3, allowed 2 to 50), with RLS enabled.
- Policy: only admins can read it. No direct writes for anyone (`revoke all` from `anon` and `authenticated`).
- New function `public.feedback_set_alert_threshold(int)`: super admins only; validates the range; writes the new value and an `activity_logs` row (`admin.feedback.threshold_changed`, with `from` and `to`) in the same transaction.
- No existing table, policy, or data is modified or deleted.

## Step 0: back up (required)

In the Supabase dashboard, confirm a recent backup or take a logical backup of the project before running anything. Note the time.

## Step 1: pre-checks (read-only)

Run in the SQL Editor. Expected results are in the comments.

```sql
-- 1a. The table must NOT exist yet. Expected: null
select to_regclass('public.feedback_settings') as settings_table;

-- 1b. Prerequisites must exist. Expected: all four non-null
select
  to_regprocedure('public.is_admin()')        as is_admin,
  to_regprocedure('public.is_super_admin()')  as is_super_admin,
  to_regclass('public.activity_logs')         as activity_logs,
  to_regclass('public.customer_feedback')     as customer_feedback;

-- 1c. Migration 008 must already be applied (feedback tables exist). Expected: 3
select count(*) from information_schema.tables
where table_schema = 'public'
  and table_name in ('feedback_branches', 'customer_feedback', 'feedback_notes');

-- 1d. At least one super admin must exist, or nobody can change the threshold. Expected: >= 1
select count(*) as super_admins from public.admin_roles where role = 'super_admin';
```

If 1a is not null, stop: the migration was already applied (or the name clashes). Do not re-run it. If 1b or 1c fail, apply the missing earlier migrations first, in filename order.

## Step 2: apply the migration

1. Open `supabase/migrations/20261217000001_feedback_settings.sql` from the repository at commit `c9efeec` or later (the version with `on conflict` and `drop policy if exists`).
2. Paste the entire file into the SQL Editor and run it once.
3. Expected: "Success. No rows returned". Any error: stop, do not retry blindly. Copy the error and check it against the rollback section.

The file is not safe to run twice (`create table` would fail on the second run). That is expected and is the reason for pre-check 1a.

## Step 3: post-checks (read-only)

```sql
-- 3a. Exactly one row, default threshold. Expected: id 1, complaint_alert_threshold 3
select id, complaint_alert_threshold, updated_at, updated_by from public.feedback_settings;

-- 3b. RLS is on. Expected: true
select relrowsecurity from pg_class where oid = 'public.feedback_settings'::regclass;

-- 3c. Exactly one policy, for select, to authenticated. Expected: 1 row
select policyname, cmd, roles from pg_policies where schemaname = 'public' and tablename = 'feedback_settings';

-- 3d. No write privileges for anon or authenticated. Expected: only authenticated/SELECT
select grantee, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'feedback_settings' and grantee in ('anon', 'authenticated')
order by grantee, privilege_type;

-- 3e. The function is not executable by anon. Expected: false
select has_function_privilege('anon', 'public.feedback_set_alert_threshold(int)', 'execute') as anon_can_run;

-- 3f. The function is executable by authenticated (the RPC still checks super admin). Expected: true
select has_function_privilege('authenticated', 'public.feedback_set_alert_threshold(int)', 'execute') as auth_can_call;
```

Do **not** change the threshold on production to test it. The functional test (raise, lower, audit row) belongs on the staging project described in `supabase/tests/staging/README.md`. The production check is the read-only list above.

## Step 4: app check on production (read-only, no changes)

1. Sign in as an admin (not super admin): `/ar/admin/feedback/settings` shows the value read-only and no save button.
2. Sign in as a super admin: the form is shown. Do not submit it on production unless a real change is intended, since it will write an audit row.

## Rollback (only if needed, and only before the app is used with the new table)

```sql
drop function if exists public.feedback_set_alert_threshold(int);
drop table if exists public.feedback_settings;
```

Notes:
- This removes only the objects that 009 created. It does not touch feedback data, admin roles, or existing policies.
- If the app code that reads `feedback_settings` is deployed, the dashboard falls back to the default threshold 3 when the table is missing, but the settings page will show an error. Roll back the code or do not deploy it until the migration is applied.
- Audit rows already written to `activity_logs` remain; they are history and are not deleted.

## Completion criteria

Migration 009 counts as complete only when:

- [ ] Step 0 backup confirmed (date and time recorded)
- [ ] Pre-checks 1a to 1d returned the expected results
- [ ] Migration ran once with "Success"
- [ ] Post-checks 3a to 3f returned the expected results
- [ ] Admin read-only check in step 4 passed

Record the date, the person who ran it, and each check result in the deployment log.
