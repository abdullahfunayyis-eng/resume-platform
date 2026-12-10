"use server";

import { redirect } from "next/navigation";
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";
import { getSiteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { allow, clientIp } from "@/lib/rate-limit";
import {
  fieldErrors,
  forgotPasswordSchema,
  mapSupabaseError,
  resetPasswordSchema,
  safeNextPath,
  signInSchema,
  signUpSchema,
  type AuthErrorCode,
} from "./validation";

export type AuthState = {
  status: "idle" | "error" | "success";
  error?: AuthErrorCode;
  fields?: Record<string, AuthErrorCode>;
  /** Echo back non-secret fields so the form keeps them after an error. */
  values?: Record<string, string>;
};

function localeFrom(formData: FormData): Locale {
  const v = String(formData.get("lang") ?? "");
  return isLocale(v) ? v : defaultLocale;
}

function str(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" ? v : undefined;
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const lang = localeFrom(formData);
  const values = { fullName: str(formData, "fullName") ?? "", email: str(formData, "email") ?? "" };
  const parsed = signUpSchema.safeParse({
    fullName: str(formData, "fullName"),
    email: str(formData, "email"),
    password: str(formData, "password"),
    confirmPassword: str(formData, "confirmPassword"),
    acceptTerms: str(formData, "acceptTerms"),
  });
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values };
  // Supabase limits auth e-mails itself; this stops one address from burning the shared quota.
  if (!allow("signup-ip", await clientIp(), 5, 3_600_000)) return { status: "error", error: "rateLimited", values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName, locale: lang },
      emailRedirectTo: `${getSiteUrl()}/auth/callback?next=${encodeURIComponent(`/${lang}/dashboard`)}`,
    },
  });
  if (error) return { status: "error", error: mapSupabaseError(error), values };

  // Email confirmation on (default): no session yet -> ask the user to check their inbox.
  // Supabase returns a user with no identities when the email is already registered,
  // and we show the same message so accounts cannot be enumerated.
  if (!data.session) return { status: "success" };
  redirect(`/${lang}/dashboard`);
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const lang = localeFrom(formData);
  const values = { email: str(formData, "email") ?? "" };
  const parsed = signInSchema.safeParse({ email: str(formData, "email"), password: str(formData, "password") });
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values };
  if (!allow("signin-ip", await clientIp(), 20, 900_000)) return { status: "error", error: "rateLimited", values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { status: "error", error: mapSupabaseError(error), values };

  redirect(safeNextPath(str(formData, "next"), `/${lang}/dashboard`));
}

export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const lang = localeFrom(formData);
  const values = { email: str(formData, "email") ?? "" };
  const parsed = forgotPasswordSchema.safeParse({ email: str(formData, "email") });
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values };
  if (!allow("reset-ip", await clientIp(), 5, 3_600_000)) return { status: "error", error: "rateLimited", values };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${getSiteUrl()}/auth/callback?next=${encodeURIComponent(`/${lang}/reset-password`)}`,
  });
  // Only surface rate limiting; otherwise always report success (no account enumeration).
  if (error && mapSupabaseError(error) === "rateLimited") return { status: "error", error: "rateLimited", values };
  return { status: "success" };
}

export async function updatePassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const lang = localeFrom(formData);
  const parsed = resetPasswordSchema.safeParse({
    password: str(formData, "password"),
    confirmPassword: str(formData, "confirmPassword"),
  });
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return { status: "error", error: "sessionExpired" };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { status: "error", error: mapSupabaseError(error) };

  redirect(`/${lang}/dashboard?password=updated`);
}

export async function signOut(formData: FormData) {
  const lang = localeFrom(formData);
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(`/${lang}`);
}
