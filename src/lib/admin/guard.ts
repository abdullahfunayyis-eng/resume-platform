import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { getCurrentUser, requireUser, type CurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type AdminRole = "super_admin" | "admin" | "moderator";
export type AdminContext = { user: CurrentUser; role: AdminRole };

/** What each role may do. Moderators read and handle messages only. */
export const can = {
  manageUsers: (r: AdminRole) => r === "super_admin" || r === "admin",
  manageTemplates: (r: AdminRole) => r === "super_admin" || r === "admin",
  manageRoles: (r: AdminRole) => r === "super_admin",
  handleMessages: (r: AdminRole) => Boolean(r),
};

export const hasSecretKey = () => Boolean(process.env.SUPABASE_SECRET_KEY?.trim());
const bootstrapEmail = () => process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase() || "";

/** The caller's admin role (RLS: a user can read only their own role row). */
export const getAdminRole = cache(async (): Promise<AdminContext | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle();
  return data ? { user, role: data.role as AdminRole } : null;
});

/** Why the first-admin bootstrap did not run (shown only to the bootstrap e-mail's owner). */
export type BootstrapIssue = "no_secret_key" | "admin_exists" | "not_confirmed" | "key_rejected" | "insert_failed";

/**
 * First-admin bootstrap. Grants super_admin to the account whose e-mail equals
 * ADMIN_BOOTSTRAP_EMAIL — only while NO admin exists, only for a confirmed
 * e-mail, and only with the server-side secret key. No credentials in code.
 */
async function tryBootstrap(user: CurrentUser): Promise<true | BootstrapIssue | null> {
  const email = bootstrapEmail();
  if (!email || user.email?.toLowerCase() !== email) return null; // not the owner: say nothing
  if (!hasSecretKey()) return "no_secret_key";
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const admin = createAdminClient();
  const { data: u, error: authError } = await admin.auth.admin.getUserById(user.id);
  if (authError || !u?.user) {
    console.error("admin bootstrap: auth admin call failed", authError?.status, authError?.code);
    return "key_rejected";
  }
  if (!u.user.email_confirmed_at) return "not_confirmed";
  const { count, error: countError } = await admin.from("admin_roles").select("user_id", { count: "exact", head: true });
  if (countError) {
    console.error("admin bootstrap: count failed", countError.code);
    return "key_rejected";
  }
  if ((count ?? 0) > 0) return "admin_exists";
  const { error } = await admin.from("admin_roles").insert({ user_id: user.id, role: "super_admin" });
  if (error) {
    console.error("admin bootstrap: insert failed", error.code);
    return "insert_failed";
  }
  await admin.from("activity_logs").insert({ user_id: user.id, action: "admin.bootstrap", entity_type: "user", entity_id: user.id });
  return true;
}

/**
 * Guard for every admin page. Non-admins get a plain 404 (the panel's
 * existence is not advertised). Returns "setup" when the operator still has
 * to configure the secret key, so the owner sees instructions instead of a 404.
 */
export async function requireAdmin(lang: Locale, path: string): Promise<AdminContext | "setup" | { issue: BootstrapIssue }> {
  const user = await requireUser(lang, path);
  const ctx = await getAdminRole();
  if (ctx) return ctx;
  const result = await tryBootstrap(user);
  if (result === true) {
    const supabase = await createClient();
    const { data } = await supabase.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle();
    if (data) return { user, role: data.role as AdminRole };
    return { issue: "insert_failed" };
  }
  if (result) return { issue: result }; // only the bootstrap e-mail's owner gets here
  if (!hasSecretKey() || !bootstrapEmail()) return "setup";
  notFound();
}
