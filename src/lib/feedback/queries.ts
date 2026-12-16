import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { FeedbackRow } from "./analytics";

/** Columns the analytics need. Customer name/phone are loaded only for list and detail views. */
const ROW_COLUMNS =
  "id, reference, created_at, visit_date, customer_type, service_type, rate_speed, rate_quality, rate_staff, rate_reception, rate_punctuality, rate_procedures, rate_cleanliness, price_perception, price_clear, price_fits_quality, suggested_price, overall_satisfaction, recommend, kind, topic, title, details, status";

const PAGE_SIZE = 1000; // requested page size (the server may return fewer)

/**
 * Every row created in [from, to] (Riyadh calendar days, inclusive), fetched page by page
 * so nothing is silently cut off. A failed page throws instead of returning partial data.
 * RLS limits this to admins.
 */
export async function loadFeedbackRows(from: string, to: string): Promise<FeedbackRow[]> {
  const supabase = await createClient();
  const out: FeedbackRow[] = [];
  // The offset advances by the rows actually returned, so a server-side row cap smaller
  // than PAGE_SIZE can never skip rows. The loop ends on an empty page.
  for (let offset = 0; ; ) {
    const { data, error } = await supabase
      .from("customer_feedback")
      .select(ROW_COLUMNS)
      .gte("created_at", `${from}T00:00:00+03:00`)
      .lte("created_at", `${to}T23:59:59.999+03:00`)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error("feedback_rows_failed");
    const page = (data ?? []) as unknown as FeedbackRow[];
    if (page.length === 0) break;
    out.push(...page);
    offset += page.length;
  }
  return out;
}

/** Recurring-complaint threshold set by a super admin (default 3). */
export async function getAlertThreshold(): Promise<number> {
  const { data } = await (await createClient())
    .from("feedback_settings")
    .select("complaint_alert_threshold")
    .eq("id", 1)
    .maybeSingle();
  return data?.complaint_alert_threshold ?? 3;
}

export type FeedbackFilters = {
  status?: string;
  kind?: string;
  topic?: string;
  q?: string;
  from?: string;
  to?: string;
};

export async function listFeedbackTable(f: FeedbackFilters, limit = 200) {
  const supabase = await createClient();
  let q = supabase
    .from("customer_feedback")
    .select("id, reference, created_at, kind, topic, title, status, overall_satisfaction, customer_type, service_type, assignee_id")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (f.status) q = q.eq("status", f.status);
  if (f.kind) q = q.eq("kind", f.kind);
  if (f.topic) q = q.eq("topic", f.topic);
  if (f.from) q = q.gte("created_at", `${f.from}T00:00:00+03:00`);
  if (f.to) q = q.lte("created_at", `${f.to}T23:59:59.999+03:00`);
  if (f.q) {
    // Only characters that are safe inside a PostgREST filter.
    const term = f.q.replace(/[^\p{L}\p{N}\s-]/gu, "").trim().slice(0, 80);
    if (term) q = q.or(`title.ilike.%${term}%,reference.ilike.%${term}%,service_type.ilike.%${term}%`);
  }
  const { data } = await q;
  return data ?? [];
}

export async function getFeedbackDetail(id: string) {
  const supabase = await createClient();
  const [{ data: row }, { data: notes }, { data: history }] = await Promise.all([
    supabase.from("customer_feedback").select("*").eq("id", id).maybeSingle(),
    supabase.from("feedback_notes").select("id, body, author_id, created_at").eq("feedback_id", id).order("created_at", { ascending: true }),
    supabase.from("feedback_history").select("id, field, old_value, new_value, actor_id, created_at").eq("feedback_id", id).order("created_at", { ascending: false }),
  ]);
  return { row, notes: notes ?? [], history: history ?? [] };
}

export async function listAssignees(): Promise<{ user_id: string; email: string }[]> {
  const { data } = await (await createClient()).rpc("feedback_assignees");
  return (data ?? []) as { user_id: string; email: string }[];
}

/** Count of complaints still open, for the admin navigation badge. */
export async function countOpenComplaints(): Promise<number> {
  const { count } = await (await createClient())
    .from("customer_feedback")
    .select("id", { count: "exact", head: true })
    .eq("kind", "complaint")
    .in("status", ["new", "in_review", "in_progress"]);
  return count ?? 0;
}

export async function getDefaultBranchName(lang: "ar" | "en"): Promise<string | null> {
  const { data } = await (await createClient()).from("feedback_branches").select("name_ar, name_en").eq("is_default", true).maybeSingle();
  return data ? (lang === "ar" ? data.name_ar : data.name_en) : null;
}
