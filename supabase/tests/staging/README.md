# Staging (test) Supabase project: feedback dashboard QA

This runbook prepares a **separate** Supabase project for end-to-end testing of
the customer feedback system. It must never point at production.

## Rules

- Use a new Supabase project dedicated to testing. Do not reuse production.
- Use only synthetic data. The seed file refuses to run if any non-test feedback row exists.
- Never put `SUPABASE_SECRET_KEY` (service role) in the browser or in `NEXT_PUBLIC_*` variables.
- Keys go into your local `.env.local` or the hosting provider's secret store. Do not commit them.
- Do not run `supabase/tests/rls_test.sql` against the test project. It deletes auth users in a temporary local database only (`npm run test:db`).

## 1. Create the project

1. Create a new Supabase project (name it e.g. `resume-platform-staging`).
2. Copy the project URL and the publishable (anon) key for the app. Copy the service key only into server-side env.

## 2. Apply migrations in order

Run every file in `supabase/migrations/` in filename order, without skipping any. The feedback system's last two files are:

- `20261216000001_customer_feedback.sql` (migration 008)
- `20261217000001_feedback_settings.sql` (migration 009)

`supabase/seed.sql` is the project's standard seed (not feedback data). Apply it only if you want the ordinary sample data for the rest of the app.

## 3. Create test accounts (manually, in the Auth dashboard)

Create three users with fictional emails you control (for example `qa-super@example.test`, `qa-admin@example.test`, `qa-user@example.test`). Use strong passwords stored only in your password manager.

| Account | Purpose | Role |
|---|---|---|
| `qa-super@...` | super admin | `super_admin` row in `admin_roles` |
| `qa-admin@...` | admin | `admin` row in `admin_roles` |
| `qa-user@...` | ordinary user | none |

Grant roles with a SQL Editor insert that uses the user's id from `auth.users`. Example for the super admin:

```sql
insert into public.admin_roles (user_id, role)
select id, 'super_admin' from auth.users where email = 'qa-super@example.test';
```

Repeat with `'admin'` for `qa-admin@...`. Do not grant a role to `qa-user`.

## 4. Load the synthetic feedback data

Run `supabase/tests/staging/seed_feedback_synthetic.sql` in the SQL Editor of the **test** project.

- Expected final line: `test_rows = 1200`, `titled_test_rows = 1200`, `statuses = 5`.
- Re-running is safe (deterministic references, `on conflict do nothing`).
- If it raises `REFUSED: ... not TEST data`, stop. The project contains non-test rows; do not force it.

The data covers all 5 statuses, all 4 kinds (complaint, suggestion, note, praise), all topics, both customer types, cleanliness N/A, phone with contact request, and dates across about 14 months. It has 1,200 rows, so it crosses the 1,000-row page size used by the dashboard and reports.

## 5. Configure the app for the test project

In `.env.local` (not committed):

```
NEXT_PUBLIC_SUPABASE_URL=<test project URL>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<test publishable key>
SUPABASE_SECRET_KEY=<test service key, server only>
```

Then start with `npm run dev` or run the production build with `npm run build && npm start`.

## 6. Manual test checklist

Mark each item with the date, the tester, and the result. Do not mark an item passed unless it was run.

### Public form (`/ar/feedback`, `/en/feedback`), desktop and mobile (360, 390, 1440 px)
- [ ] Empty submit shows field errors; the error appears next to each field.
- [ ] Valid submit shows a reference `FB-YYMMDD-XXXXX`.
- [ ] Double-click on submit creates one row (check the table count).
- [ ] Phone is required when "contact me" is selected.
- [ ] Complaint without topic is rejected.
- [ ] Layout has no horizontal scrolling; stars and radio cards are tappable.
- [ ] Arabic is RTL; English is LTR.

### Access control
- [ ] Visitor opening `/ar/admin/feedback` is redirected to login.
- [ ] `qa-user` opening `/ar/admin/feedback` gets 404 (not a redirect loop, not data).
- [ ] `qa-user` calling `/api/admin/reports?type=satisfaction&format=pdf` gets 403.
- [ ] `qa-admin` can view the dashboard, detail page, and reports.
- [ ] `qa-admin` opening `/ar/admin/feedback/settings` sees the value read-only (no save button).
- [ ] `qa-super` can change the threshold on `/ar/admin/feedback/settings`.
- [ ] A threshold change appears in the activity log with old and new values.
- [ ] Threshold 1 or 51 is rejected with a message.

### Dashboard and recurring-complaint alert
- [ ] KPI cards show numbers consistent with the table.
- [ ] Changing the period (30/90/365 days) changes the charts.
- [ ] Filter by status, kind, topic, and search works.
- [ ] Alert banner appears when a topic has at least the threshold of complaints in 30 days; it does not count suggestions or other kinds.
- [ ] After raising the threshold above the count, the banner disappears.

### Follow-up
- [ ] Change status, owner, and action taken; the history shows the change.
- [ ] Add an internal note; the customer does not see it on the public form.
- [ ] Resolving sets the resolved date; reopening clears it.
- [ ] The owner list contains only admins.

### Reports and exports
- [ ] Default period is the last 12 months; the preview shows the record count and period.
- [ ] Custom period (from/to) works and the count changes.
- [ ] PDF downloads, opens, shows the logo, Arabic text, and 8 sections.
- [ ] Excel downloads and opens; the summary sheet shows the record count; text that begins with `=` is not evaluated.
- [ ] For the full 1,200-row set, the record count equals the number of rows in the table for the same period (no silent cap).
- [ ] Each export creates one activity-log row with no customer text.

### Security spot checks
- [ ] Browser devtools: no `SUPABASE_SECRET_KEY` value in any loaded script or response.
- [ ] Anonymous REST call to `customer_feedback` (with the publishable key) returns no rows.
- [ ] Anonymous direct update of a feedback row is refused.

## 7. What the automated tests already cover (not a substitute for this checklist)

- `npm run test:db`: runs the RLS suite against a temporary local PostgreSQL 16 with a minimal auth stub. It covers table RLS, column grants, the threshold function, and the audit row.
- `npx vitest run`: unit tests for validation, analytics, paging, exports, and admin actions with mocked clients.

These do **not** exercise a live Supabase project, GoTrue login, or real browser sessions. Those are the items above that must be run by hand against the test project.
