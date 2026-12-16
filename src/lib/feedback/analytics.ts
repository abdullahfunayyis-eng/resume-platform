/**
 * Pure analytics over customer feedback rows: KPIs, report sections, recurring-complaint alerts
 * and rule-based recommendations. No I/O here, so every number is testable.
 * All dates are Asia/Riyadh (UTC+3, no DST), matching the database views.
 */
import { SERVICE_RATINGS, OPEN_STATUSES, type ServiceRating } from "./schema";

export type FeedbackRow = {
  id: string;
  reference: string;
  created_at: string;
  visit_date: string;
  customer_type: "individual" | "company";
  service_type: string;
  rate_speed: number;
  rate_quality: number;
  rate_staff: number;
  rate_reception: number;
  rate_punctuality: number;
  rate_procedures: number;
  rate_cleanliness: number | null;
  price_perception: "very_good" | "good" | "high" | "very_high";
  price_clear: "yes" | "partly" | "no";
  price_fits_quality: "yes" | "partly" | "no";
  suggested_price: number | null;
  overall_satisfaction: number;
  recommend: "yes" | "maybe" | "no";
  kind: "complaint" | "suggestion" | "note" | "praise";
  topic: "price" | "staff" | "service_quality" | "procedures" | "cleanliness" | "other" | null;
  title: string;
  details: string;
  status: "new" | "in_review" | "in_progress" | "resolved" | "closed";
  customer_name?: string | null;
  customer_phone?: string | null;
  wants_contact?: boolean;
};

const RATING_COLUMN: Record<ServiceRating, keyof FeedbackRow> = {
  speed: "rate_speed",
  quality: "rate_quality",
  staff: "rate_staff",
  reception: "rate_reception",
  punctuality: "rate_punctuality",
  procedures: "rate_procedures",
  cleanliness: "rate_cleanliness",
};

const round1 = (n: number) => Math.round(n * 10) / 10;
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
/** One customer's average over the service items they rated. */
const rowService = (r: FeedbackRow) =>
  avg(SERVICE_RATINGS.map((k) => r[RATING_COLUMN[k]]).filter((v): v is number => typeof v === "number"));

/** Asia/Riyadh calendar date (YYYY-MM-DD) for an instant. */
export function riyadhDate(instant: Date): string {
  return new Date(instant.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
}

export type ReportType = "daily" | "weekly" | "monthly" | "complaints" | "suggestions" | "prices" | "service" | "satisfaction";
export const REPORT_TYPES: ReportType[] = ["daily", "weekly", "monthly", "complaints", "suggestions", "prices", "service", "satisfaction"];

/**
 * Period for a report, ending today (Riyadh). A custom from/to always wins.
 * Without one: daily = today, weekly = 7 days, monthly = 30 days, every other report = last 12 months.
 */
export function periodFor(type: ReportType, now: Date, custom?: { from?: string; to?: string }): { from: string; to: string } {
  const to = custom?.to && /^\d{4}-\d{2}-\d{2}$/.test(custom.to) ? custom.to : riyadhDate(now);
  if (custom?.from && /^\d{4}-\d{2}-\d{2}$/.test(custom.from)) return { from: custom.from, to };
  const back = (days: number) => {
    const d = new Date(`${to}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - days);
    return d.toISOString().slice(0, 10);
  };
  if (type === "daily") return { from: to, to };
  if (type === "weekly") return { from: back(6), to };
  if (type === "monthly") return { from: back(29), to };
  return { from: back(364), to }; // 12 months, inclusive
}

export type ItemAverage = { key: ServiceRating; avg: number | null; n: number };

export type Summary = {
  total: number;
  avgSatisfaction: number | null;
  avgService: number | null;
  items: ItemAverage[];
  recommendYesPct: number;
  pricePositivePct: number;
  priceClearYesPct: number;
  priceFitYesPct: number;
  priceDist: Record<FeedbackRow["price_perception"], number>;
  kinds: Record<FeedbackRow["kind"], number>;
  openComplaints: number;
  topicCounts: Record<NonNullable<FeedbackRow["topic"]>, number>;
  topComplaints: { title: string; count: number; topic: FeedbackRow["topic"] }[];
  topSuggestions: { title: string; count: number; topic: FeedbackRow["topic"] }[];
  byCustomerType: { individual: { n: number; avg: number | null }; company: { n: number; avg: number | null } };
  byService: { service: string; n: number; avg: number | null }[];
  monthly: { month: string; n: number; avgSatisfaction: number | null; avgService: number | null }[];
  strengths: { key: ServiceRating; avg: number }[];
  weaknesses: { key: ServiceRating; avg: number }[];
};

function topTitles(rows: FeedbackRow[], limit = 5) {
  const map = new Map<string, { title: string; count: number; topic: FeedbackRow["topic"] }>();
  for (const r of rows) {
    const key = r.title.trim().toLowerCase().replace(/\s+/g, " ");
    const cur = map.get(key);
    if (cur) cur.count++;
    else map.set(key, { title: r.title.trim(), count: 1, topic: r.topic });
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title)).slice(0, limit);
}

export function summarize(rows: FeedbackRow[]): Summary {
  const items: ItemAverage[] = SERVICE_RATINGS.map((key) => {
    const vals = rows.map((r) => r[RATING_COLUMN[key]]).filter((v): v is number => typeof v === "number");
    return { key, avg: avg(vals) === null ? null : round1(avg(vals)!), n: vals.length };
  });
  const perRowService = rows.map(rowService).filter((v): v is number => v !== null);

  const kinds = { complaint: 0, suggestion: 0, note: 0, praise: 0 } as Summary["kinds"];
  const priceDist = { very_good: 0, good: 0, high: 0, very_high: 0 } as Summary["priceDist"];
  const topicCounts = { price: 0, staff: 0, service_quality: 0, procedures: 0, cleanliness: 0, other: 0 } as Summary["topicCounts"];
  let recYes = 0, priceOk = 0, clearYes = 0, fitYes = 0, openComplaints = 0;
  for (const r of rows) {
    kinds[r.kind]++;
    priceDist[r.price_perception]++;
    if (r.recommend === "yes") recYes++;
    if (r.price_perception === "very_good" || r.price_perception === "good") priceOk++;
    if (r.price_clear === "yes") clearYes++;
    if (r.price_fits_quality === "yes") fitYes++;
    if (r.topic && (r.kind === "complaint" || r.kind === "suggestion")) topicCounts[r.topic]++;
    if (r.kind === "complaint" && (OPEN_STATUSES as readonly string[]).includes(r.status)) openComplaints++;
  }

  const byType = (t: "individual" | "company") => {
    const sub = rows.filter((r) => r.customer_type === t);
    return { n: sub.length, avg: avg(sub.map((r) => r.overall_satisfaction)) === null ? null : round1(avg(sub.map((r) => r.overall_satisfaction))!) };
  };

  const serviceMap = new Map<string, FeedbackRow[]>();
  for (const r of rows) serviceMap.set(r.service_type, [...(serviceMap.get(r.service_type) ?? []), r]);
  const byService = [...serviceMap.entries()]
    .map(([service, rs]) => ({ service, n: rs.length, avg: avg(rs.map((r) => r.overall_satisfaction)) === null ? null : round1(avg(rs.map((r) => r.overall_satisfaction))!) }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 8);

  const monthMap = new Map<string, FeedbackRow[]>();
  for (const r of rows) {
    const m = riyadhDate(new Date(r.created_at)).slice(0, 7);
    monthMap.set(m, [...(monthMap.get(m) ?? []), r]);
  }
  const monthly = [...monthMap.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([month, rs]) => {
      const sat = avg(rs.map((r) => r.overall_satisfaction));
      const svc = avg(rs.map(rowService).filter((v): v is number => v !== null));
      return {
        month,
        n: rs.length,
        avgSatisfaction: sat === null ? null : round1(sat),
        avgService: svc === null ? null : round1(svc),
      };
    });

  const rated = items.filter((i) => i.avg !== null) as { key: ServiceRating; avg: number }[];
  const strengths = rated.filter((i) => i.avg >= 4).sort((a, b) => b.avg - a.avg).slice(0, 3);
  const weaknesses = rated.filter((i) => i.avg <= 3).sort((a, b) => a.avg - b.avg).slice(0, 3);

  const satAvg = avg(rows.map((r) => r.overall_satisfaction));
  const svcAvg = avg(perRowService);
  return {
    total: rows.length,
    avgSatisfaction: satAvg === null ? null : round1(satAvg),
    avgService: svcAvg === null ? null : round1(svcAvg),
    items,
    recommendYesPct: pct(recYes, rows.length),
    pricePositivePct: pct(priceOk, rows.length),
    priceClearYesPct: pct(clearYes, rows.length),
    priceFitYesPct: pct(fitYes, rows.length),
    priceDist,
    kinds,
    openComplaints,
    topicCounts,
    topComplaints: topTitles(rows.filter((r) => r.kind === "complaint")),
    topSuggestions: topTitles(rows.filter((r) => r.kind === "suggestion")),
    byCustomerType: { individual: byType("individual"), company: byType("company") },
    byService,
    monthly,
    strengths,
    weaknesses,
  };
}

export type Alert = { topic: NonNullable<FeedbackRow["topic"]>; count: number; lastAt: string };

/**
 * Recurring complaints: a topic (price, staff, service quality, ...) that received at least
 * `threshold` complaints inside the last `windowDays` days.
 */
export function recurringComplaintAlerts(rows: FeedbackRow[], now: Date, windowDays = 30, threshold = 3): Alert[] {
  const since = now.getTime() - windowDays * 86_400_000;
  const map = new Map<string, Alert>();
  for (const r of rows) {
    if (r.kind !== "complaint" || !r.topic) continue;
    const t = new Date(r.created_at).getTime();
    if (t < since) continue;
    const cur = map.get(r.topic);
    if (!cur) map.set(r.topic, { topic: r.topic, count: 1, lastAt: r.created_at });
    else {
      cur.count++;
      if (r.created_at > cur.lastAt) cur.lastAt = r.created_at;
    }
  }
  return [...map.values()].filter((a) => a.count >= threshold).sort((a, b) => b.count - a.count);
}

export type Recommendation = { code: string; params?: Record<string, string | number> };

/**
 * Practical management recommendations, rule-based on the numbers above.
 * Returns codes; the view maps them to translated sentences.
 */
export function recommendations(s: Summary): Recommendation[] {
  const out: Recommendation[] = [];
  if (s.total === 0) return [{ code: "noData" }];
  if (s.pricePositivePct < 50) out.push({ code: "priceReview", params: { pct: s.pricePositivePct } });
  if (s.priceClearYesPct < 60) out.push({ code: "priceClarity", params: { pct: s.priceClearYesPct } });
  for (const w of s.weaknesses) out.push({ code: "weakItem", params: { item: w.key, avg: w.avg } });
  if (s.openComplaints > 0) out.push({ code: "openComplaints", params: { n: s.openComplaints } });
  const topTopic = (Object.entries(s.topicCounts) as [string, number][]).sort((a, b) => b[1] - a[1])[0];
  if (topTopic && topTopic[1] >= 3) out.push({ code: "topTopic", params: { topic: topTopic[0], n: topTopic[1] } });
  if (s.recommendYesPct < 60) out.push({ code: "recommendLow", params: { pct: s.recommendYesPct } });
  if (s.strengths.length) out.push({ code: "keepStrengths", params: { item: s.strengths[0].key } });
  if (out.length === 1 && out[0].code === "keepStrengths") out.push({ code: "keepMonitoring" });
  return out;
}
