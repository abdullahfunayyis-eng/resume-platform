"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient as createStatelessClient } from "@supabase/supabase-js";
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";
import { getPublicEnv } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, mapSupabaseError, resetPasswordSchema, type AuthErrorCode } from "@/lib/auth/validation";
import { allow } from "@/lib/rate-limit";

export type AccountState = { status: "idle" | "error" | "success"; error?: AuthErrorCode | "wrongPassword" | "confirmPhrase" | "lastSuperAdmin" | "noSecretKey"; fields?: Record<string, string> };

const langOf = (fd: FormData): Locale => {
  const v = String(fd.get("lang") ?? "");
  return isLocale(v) ? v : defaultLocale;
};
const str = (fd: FormData, k: string) => (typeof fd.get(k) === "string" ? String(fd.get(k)) : "");

/** Checks a password without touching the user's session cookies. */
async function passwordIsCorrect(email: string, password: string): Promise<boolean> {
  const env = getPublicEnv();
  const client = createStatelessClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (!error && data.session) await client.auth.signOut({ scope: "local" }).catch(() => undefined);
  return !error;
}

const profileSchema = z.object({
  fullName: z.string().trim().min(2, { error: "required" }).max(120, { error: "required" }),
  locale: z.enum(["ar", "en"]),
});

export async function updateProfile(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const user = await getCurrentUser();
  if (!user) return { status: "error", error: "sessionExpired" };
  const parsed = profileSchema.safeParse({ fullName: str(fd, "fullName"), locale: str(fd, "locale") });
  if (!parsed.success) return { status: "error", fields: { fullName: "required" } };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: parsed.data.fullName, preferred_locale: parsed.data.locale }).eq("id", user.id);
  if (error) return { status: "error", error: "unknown" };
  // keep the session's display name in step (the header reads it from the token)
  await supabase.auth.updateUser({ data: { full_name: parsed.data.fullName, locale: parsed.data.locale } });
  revalidatePath("/", "layout");
  return { status: "success" };
}

export async function changePassword(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const user = await getCurrentUser();
  if (!user?.email) return { status: "error", error: "sessionExpired" };
  if (!allow("password-change", user.id, 5, 900_000)) return { status: "error", error: "rateLimited" };
  const current = str(fd, "currentPassword");
  if (!current) return { status: "error", fields: { currentPassword: "required" } };
  const parsed = resetPasswordSchema.safeParse({ password: str(fd, "password"), confirmPassword: str(fd, "confirmPassword") });
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error) };
  if (!(await passwordIsCorrect(user.email, current))) return { status: "error", fields: { currentPassword: "wrongPassword" } };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { status: "error", error: mapSupabaseError(error) };
  await supabase.from("activity_logs").insert({ user_id: user.id, action: "account.password_changed", entity_type: "user" });
  return { status: "success" };
}

/** Ends every session of this account (all browsers and devices). */
export async function signOutEverywhere(fd: FormData) {
  const lang = langOf(fd);
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect(`/${lang}/login?signedOut=all`);
}

/**
 * Permanently deletes the account and everything in it (resumes, analyses,
 * letters, applications cascade from the profile). Requires the password and a
 * typed confirmation. The last super admin can't delete themselves.
 */
export async function deleteAccount(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const lang = langOf(fd);
  const user = await getCurrentUser();
  if (!user?.email) return { status: "error", error: "sessionExpired" };
  if (!allow("account-delete", user.id, 5, 900_000)) return { status: "error", error: "rateLimited" };
  const phrase = lang === "ar" ? "احذف حسابي" : "DELETE";
  if (str(fd, "confirm").trim() !== phrase) return { status: "error", fields: { confirm: "confirmPhrase" } };
  if (!(await passwordIsCorrect(user.email, str(fd, "password")))) return { status: "error", fields: { password: "wrongPassword" } };
  if (!process.env.SUPABASE_SECRET_KEY?.trim()) return { status: "error", error: "noSecretKey" };

  const { createAdminClient } = await import("@/lib/supabase/admin");
  const admin = createAdminClient();
  const { data: role } = await admin.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (role?.role === "super_admin") {
    const { count } = await admin.from("admin_roles").select("user_id", { count: "exact", head: true }).eq("role", "super_admin");
    if ((count ?? 0) <= 1) return { status: "error", error: "lastSuperAdmin" };
  }
  // Anonymous audit entry: user_id becomes NULL when the profile is deleted.
  await admin.from("activity_logs").insert({ user_id: user.id, action: "account.deleted", entity_type: "user" });
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("account deletion failed", error.status, error.code);
    return { status: "error", error: "unknown" };
  }
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  redirect(`/${lang}?account=deleted`);
}
