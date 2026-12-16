-- =====================================================================
-- Synthetic feedback data for the STAGING / TEST Supabase project only.
--
-- Safety rules built into this file:
--   * It never deletes or updates anything.
--   * It refuses to run if customer_feedback already contains any row whose
--     title does not start with "TEST:" (i.e. possibly real customer data).
--   * All names, phones and texts are fictional. Phones use 0500000xxx.
--   * Re-running it is safe: references are deterministic and conflicting
--     rows are skipped (on conflict do nothing).
--
-- Run it in the SQL Editor of the TEST project, AFTER migrations 001..009.
-- Never run it on the production project.
-- =====================================================================

do $guard$
begin
  if exists (
    select 1 from public.customer_feedback
    where title not like 'TEST:%'
  ) then
    raise exception 'REFUSED: customer_feedback has rows that are not TEST data. Nothing was written.';
  end if;
end
$guard$;

-- 1,200 rows spread over roughly 14 months, covering every status, kind,
-- topic, customer type, price answer, and optional cleanliness/phone/contact.
-- This is above the 1,000-row page size, so pagination is exercised.
with alpha as (
  select 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'::text as chars
),
series as (
  select n from generate_series(1, 1200) as n
),
base as (
  select
    n,
    -- spread created_at over ~420 days back from today (Riyadh-agnostic)
    (now() - ((n * 7) % 420) * interval '1 day' - ((n * 13) % 24) * interval '1 hour') as created,
    (current_date - ((n * 7) % 420)) as visit,
    (array['new','in_review','in_progress','resolved','closed'])[1 + (n % 5)] as status,
    (array['complaint','suggestion','note','praise'])[1 + (n % 4)] as kind,
    (array['price','staff','service_quality','procedures','cleanliness','other'])[1 + (n % 6)] as topic,
    (array['individual','company'])[1 + (n % 2)] as ctype,
    (array['very_good','good','high','very_high'])[1 + (n % 4)] as price_perc,
    (array['yes','partly','no'])[1 + (n % 3)] as price_clear,
    (array['yes','partly','no'])[1 + ((n / 3) % 3)] as price_fit,
    (array['yes','maybe','no'])[1 + (n % 3)] as recommend,
    1 + (n % 5) as sat,
    1 + ((n + 1) % 5) as r_speed,
    1 + ((n + 2) % 5) as r_quality,
    1 + ((n + 3) % 5) as r_staff,
    1 + ((n + 4) % 5) as r_reception,
    1 + (n % 4) as r_punct,
    1 + ((n * 3) % 5) as r_proc,
    case when n % 4 = 0 then null else 1 + ((n * 2) % 5) end as r_clean,
    (n % 7 = 0) as wants_contact
  from series
)
insert into public.customer_feedback (
  reference, client_token, branch_id,
  customer_name, customer_phone, customer_type, visit_date, service_type,
  rate_speed, rate_quality, rate_staff, rate_reception, rate_punctuality,
  rate_procedures, rate_cleanliness,
  price_perception, price_clear, price_fits_quality, suggested_price,
  overall_satisfaction, recommend, liked_most,
  kind, topic, title, details, expected_resolution, wants_contact,
  status, action_taken, resolved_at, created_at, updated_at
)
select
  -- FB-YYMMDD-XXXXX; the 5 chars come from n in base 32 (unique per n)
  'FB-' || to_char(b.created, 'YYMMDD') || '-' ||
    substr(a.chars, (b.n % 32) + 1, 1) ||
    substr(a.chars, ((b.n / 32) % 32) + 1, 1) ||
    substr(a.chars, ((b.n / 1024) % 32) + 1, 1) ||
    substr(a.chars, ((b.n / 32768) % 32) + 1, 1) ||
    substr(a.chars, ((b.n / 1048576) % 32) + 1, 1),
  md5('test-feedback-' || b.n)::uuid,
  (select id from public.feedback_branches where is_default limit 1),
  case when b.n % 5 = 0 then null else 'TEST عميل ' || b.n end,
  case when b.wants_contact then '0500000' || lpad((b.n % 1000)::text, 3, '0') else null end,
  b.ctype,
  b.visit,
  'TEST خدمة ' || (1 + b.n % 4),
  b.r_speed, b.r_quality, b.r_staff, b.r_reception, b.r_punct, b.r_proc, b.r_clean,
  b.price_perc, b.price_clear, b.price_fit,
  case when b.n % 3 = 0 then (100 + b.n % 900)::numeric(12,2) else null end,
  b.sat, b.recommend,
  case when b.n % 2 = 0 then 'TEST نص تجريبي عن ما أعجب العميل' else null end,
  b.kind::public.feedback_kind,
  b.topic::public.feedback_topic,
  'TEST: ملاحظة تجريبية رقم ' || b.n,
  'TEST: نص تجريبي مُولَّد لاختبار القائمة والتصفية والتقارير رقم ' || b.n || '. لا يمثل عميلاً حقيقياً.',
  case when b.n % 6 = 0 then 'TEST: نتيجة متوقعة تجريبية' else null end,
  b.wants_contact,
  b.status::public.feedback_status,
  case when b.status in ('in_progress','resolved','closed') then 'TEST: إجراء تجريبي' else null end,
  case when b.status in ('resolved','closed') then b.created + interval '3 days' else null end,
  b.created,
  b.created
from base b
cross join alpha a
on conflict (reference) do nothing;

-- Verification (read-only). Expected: 1200 TEST rows, 5 statuses present.
select count(*) as test_rows,
       count(*) filter (where title like 'TEST:%') as titled_test_rows,
       count(distinct status) as statuses
from public.customer_feedback;
