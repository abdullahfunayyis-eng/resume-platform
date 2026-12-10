import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AdminRole } from "./guard";

export type AdminStats = {
  total_users: number; new_users: number; total_resumes: number; new_resumes: number;
  total_analyses: number; new_analyses: number; cover_letters: number;
  ai_requests: number; ai_tokens: number; errors: number; period_days: number;
};
export type DailyRow = { day: string; users: number; resumes: number; analyses: number };
export type AdminUser = {
  id: string; email: string; full_name: string | null; created_at: string; last_sign_in_at: string | null;
  email_confirmed: boolean; banned: boolean; role: AdminRole | null; resumes: number; analyses: number; letters: number; total_count: number;
};
export type ContactMessage = { id: string; name: string; email: string; subject: string | null; message: string; locale: "ar" | "en"; handled: boolean; created_at: string };

export async function getStats(days = 30): Promise<AdminStats | null> {
  const { data } = await (await createClient()).rpc("admin_stats", { p_days: days });
  return (data as AdminStats) ?? null;
}
export async function getDaily(days = 30): Promise<DailyRow[]> {
  const { data } = await (await createClient()).rpc("admin_daily", { p_days: days });
  return ((data ?? []) as DailyRow[]).map((r) => ({ ...r, users: Number(r.users), resumes: Number(r.resumes), analyses: Number(r.analyses) }));
}
export async function getEvents(days = 30): Promise<{ action: string; total: number }[]> {
  const { data } = await (await createClient()).rpc("admin_events", { p_days: days });
  return ((data ?? []) as { action: string; total: number }[]).map((r) => ({ ...r, total: Number(r.total) }));
}
export async function listUsers(search: string, page: number, size = 25): Promise<{ rows: AdminUser[]; total: number }> {
  const { data } = await (await createClient()).rpc("admin_list_users", { p_search: search, p_limit: size, p_offset: page * size });
  const rows = ((data ?? []) as AdminUser[]).map((r) => ({ ...r, resumes: Number(r.resumes), analyses: Number(r.analyses), letters: Number(r.letters) }));
  return { rows, total: Number(rows[0]?.total_count ?? 0) };
}
export async function listAdmins(): Promise<AdminUser[]> {
  const { data } = await (await createClient()).rpc("admin_list_users", { p_search: "", p_limit: 100, p_offset: 0 });
  // small deployments: admins are few; when users exceed 100, roles are still visible via search
  return ((data ?? []) as AdminUser[]).filter((u) => u.role);
}
export async function listMessages(filter: "open" | "all"): Promise<ContactMessage[]> {
  let q = (await createClient()).from("contact_messages").select("id, name, email, subject, message, locale, handled, created_at").order("created_at", { ascending: false }).limit(100);
  if (filter === "open") q = q.eq("handled", false);
  const { data } = await q;
  return (data ?? []) as ContactMessage[];
}
export async function countOpenMessages(): Promise<number> {
  const { count } = await (await createClient()).from("contact_messages").select("id", { count: "exact", head: true }).eq("handled", false);
  return count ?? 0;
}
export async function listTemplates() {
  const { data } = await (await createClient()).from("resume_templates").select("id, slug, name_ar, name_en, is_active, category").order("sort_order", { ascending: true });
  return data ?? [];
}
export async function getErrors() {
  const { data } = await (await createClient()).rpc("admin_recent_errors", { p_limit: 30 });
  return (data ?? []) as { created_at: string; action: string; entity_type: string | null; code: string | null }[];
}
export async function getAudit() {
  const { data } = await (await createClient()).rpc("admin_audit", { p_limit: 50 });
  return (data ?? []) as { created_at: string; actor_email: string | null; action: string; target_email: string | null; metadata: Record<string, unknown> }[];
}
