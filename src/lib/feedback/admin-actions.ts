"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdminRole } from "@/lib/admin/guard";
import { STATUSES } from "./schema";
import { listAssignees } from "./queries";

export type FeedbackActionResult =
  | { ok: true }
  | { ok: false; error: "forbidden" | "invalid" | "not_found" | "unknown" };

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v) ? v : null);

/** Any admin role may handle feedback (the same rule as contact messages). */
async function requireAdminCtx() {
  const ctx = await getAdminRole();
  return ctx ? ctx : null;
}

/**
 * Updates status, assignee and the action taken. Empty assignee clears it.
 * The database records every change in feedback_history.
 */
export async function updateFeedbackFollowUp(formData: FormData): Promise<FeedbackActionResult> {
  if (!(await requireAdminCtx())) return { ok: false, error: "forbidden" };
  const id = uuid(formData.get("id"));
  const status = String(formData.get("status") ?? "");
  const assignee = String(formData.get("assigneeId") ?? "").trim();
  const assigneeId = assignee === "" ? null : uuid(assignee);
  const action = String(formData.get("actionTaken") ?? "").trim();
  if (!id || !(STATUSES as readonly string[]).includes(status) || (assignee !== "" && !assigneeId) || action.length > 2000) {
    return { ok: false, error: "invalid" };
  }
  // The owner must be an admin: the list comes from the database function, which is admin-only.
  if (assigneeId && !(await listAssignees()).some((a) => a.user_id === assigneeId)) {
    return { ok: false, error: "invalid" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customer_feedback")
    .update({ status: status as (typeof STATUSES)[number], assignee_id: assigneeId, action_taken: action || null })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: "unknown" };
  if (!data) return { ok: false, error: "not_found" };
  revalidatePath("/[lang]/admin/feedback", "page");
  revalidatePath(`/[lang]/admin/feedback/${id}`, "page");
  return { ok: true };
}

/** Adds an internal note. Customers never see notes. */
export async function addFeedbackNote(formData: FormData): Promise<FeedbackActionResult> {
  const ctx = await requireAdminCtx();
  if (!ctx) return { ok: false, error: "forbidden" };
  const id = uuid(formData.get("id"));
  const body = String(formData.get("body") ?? "").trim();
  if (!id || body.length < 1 || body.length > 2000) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("feedback_notes").insert({ feedback_id: id, author_id: ctx.user.id, body });
  if (error) return { ok: false, error: error.code === "42501" ? "forbidden" : "unknown" };
  revalidatePath(`/[lang]/admin/feedback/${id}`, "page");
  return { ok: true };
}

/**
 * Recurring-complaint threshold (2 to 50). Super admins only; the database function
 * enforces the role and writes the old and new values to the audit log.
 */
export async function setAlertThreshold(formData: FormData): Promise<FeedbackActionResult> {
  const ctx = await getAdminRole();
  if (!ctx || ctx.role !== "super_admin") return { ok: false, error: "forbidden" };
  const n = Number(formData.get("threshold"));
  if (!Number.isInteger(n) || n < 2 || n > 50) return { ok: false, error: "invalid" };
  const { error } = await (await createClient()).rpc("feedback_set_alert_threshold", { p_value: n });
  if (error) {
    if (error.code === "42501") return { ok: false, error: "forbidden" };
    if (error.code === "22023") return { ok: false, error: "invalid" };
    return { ok: false, error: "unknown" };
  }
  revalidatePath("/[lang]/admin/feedback", "page");
  revalidatePath("/[lang]/admin/feedback/settings", "page");
  return { ok: true };
}
