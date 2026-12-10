"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { can, getAdminRole, hasSecretKey } from "./guard";

export type AdminActionResult = { ok: true } | { ok: false; error: "forbidden" | "not_found" | "self" | "is_admin" | "no_secret_key" | "invalid" | "unknown" };

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
const ROLES = ["super_admin", "admin", "moderator"] as const;

async function audit(action: string, entityType: string, entityId: string | null, metadata: Record<string, unknown> = {}) {
  const ctx = await getAdminRole();
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("activity_logs").insert({ user_id: ctx.user.id, action, entity_type: entityType, entity_id: entityId, metadata });
}

/** Suspends or reactivates an account (sign-in blocked). Admins and super admins only; never an admin account or yourself. */
export async function setUserSuspended(userId: string, suspended: boolean): Promise<AdminActionResult> {
  const ctx = await getAdminRole();
  if (!ctx || !can.manageUsers(ctx.role)) return { ok: false, error: "forbidden" };
  const id = uuid(userId);
  if (!id) return { ok: false, error: "invalid" };
  if (id === ctx.user.id) return { ok: false, error: "self" };
  if (!hasSecretKey()) return { ok: false, error: "no_secret_key" };
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const admin = createAdminClient();
  const { data: target } = await admin.from("admin_roles").select("role").eq("user_id", id).maybeSingle();
  if (target) return { ok: false, error: "is_admin" };
  const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: suspended ? "876000h" : "none" });
  if (error) return { ok: false, error: error.status === 404 ? "not_found" : "unknown" };
  await audit(suspended ? "admin.user.suspended" : "admin.user.reactivated", "user", id);
  revalidatePath("/[lang]/admin/users", "page");
  return { ok: true };
}

export async function grantRole(formData: FormData): Promise<AdminActionResult> {
  const ctx = await getAdminRole();
  if (!ctx || !can.manageRoles(ctx.role)) return { ok: false, error: "forbidden" };
  const email = String(formData.get("email") ?? "").trim().slice(0, 254);
  const role = String(formData.get("role") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !(ROLES as readonly string[]).includes(role)) return { ok: false, error: "invalid" };
  const { error } = await (await createClient()).rpc("admin_grant_role", { p_email: email, p_role: role });
  if (error) return { ok: false, error: error.code === "P0002" ? "not_found" : error.code === "42501" ? "forbidden" : "unknown" };
  revalidatePath("/[lang]/admin/admins", "page");
  return { ok: true };
}

export async function revokeRole(userId: string): Promise<AdminActionResult> {
  const ctx = await getAdminRole();
  if (!ctx || !can.manageRoles(ctx.role)) return { ok: false, error: "forbidden" };
  const id = uuid(userId);
  if (!id) return { ok: false, error: "invalid" };
  if (id === ctx.user.id) return { ok: false, error: "self" };
  const { error } = await (await createClient()).rpc("admin_revoke_role", { p_user: id });
  if (error) return { ok: false, error: "unknown" };
  revalidatePath("/[lang]/admin/admins", "page");
  return { ok: true };
}

export async function setMessageHandled(messageId: string, handled: boolean): Promise<AdminActionResult> {
  const ctx = await getAdminRole();
  if (!ctx || !can.handleMessages(ctx.role)) return { ok: false, error: "forbidden" };
  const id = uuid(messageId);
  if (!id) return { ok: false, error: "invalid" };
  const { data, error } = await (await createClient()).from("contact_messages").update({ handled: !!handled }).eq("id", id).select("id").maybeSingle();
  if (error || !data) return { ok: false, error: "not_found" };
  await audit(handled ? "admin.message.handled" : "admin.message.reopened", "contact_message", id);
  revalidatePath("/[lang]/admin/messages", "page");
  return { ok: true };
}

export async function setTemplateActive(templateId: string, active: boolean): Promise<AdminActionResult> {
  const ctx = await getAdminRole();
  if (!ctx || !can.manageTemplates(ctx.role)) return { ok: false, error: "forbidden" };
  const id = uuid(templateId);
  if (!id) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  if (!active) {
    const { count } = await supabase.from("resume_templates").select("id", { count: "exact", head: true }).eq("is_active", true);
    if ((count ?? 0) <= 1) return { ok: false, error: "invalid" }; // keep at least one template available
  }
  const { data, error } = await supabase.from("resume_templates").update({ is_active: !!active }).eq("id", id).select("id").maybeSingle();
  if (error || !data) return { ok: false, error: "not_found" };
  await audit(active ? "admin.template.enabled" : "admin.template.disabled", "template", id);
  revalidatePath("/[lang]/admin/templates", "page");
  return { ok: true };
}
