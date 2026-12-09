import { z } from "zod";

/** Error codes are translated in the UI (dict.auth.errors[code]). */
export type AuthErrorCode =
  | "required"
  | "invalidEmail"
  | "passwordTooShort"
  | "passwordWeak"
  | "passwordMismatch"
  | "nameTooLong"
  | "termsRequired"
  | "invalidCredentials"
  | "emailNotConfirmed"
  | "emailTaken"
  | "rateLimited"
  | "sessionExpired"
  | "unknown";

const email = z
  .string({ error: "required" })
  .trim()
  .min(1, { error: "required" })
  .max(254, { error: "invalidEmail" })
  .pipe(z.email({ error: "invalidEmail" }))
  .transform((v) => v.toLowerCase());

const newPassword = z
  .string({ error: "required" })
  .min(8, { error: "passwordTooShort" })
  .max(72, { error: "passwordWeak" })
  .refine((v) => /[A-Za-z؀-ۿ]/.test(v) && /\d/.test(v), { error: "passwordWeak" });

export const signInSchema = z.object({
  email,
  password: z.string({ error: "required" }).min(1, { error: "required" }),
});

export const signUpSchema = z
  .object({
    fullName: z
      .string({ error: "required" })
      .trim()
      .min(2, { error: "required" })
      .max(120, { error: "nameTooLong" }),
    email,
    password: newPassword,
    confirmPassword: z.string({ error: "required" }),
    acceptTerms: z.literal("on", { error: "termsRequired" }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    error: "passwordMismatch",
    // run even when other fields are invalid, so all errors show at once
    when: (p) => typeof (p.value as { confirmPassword?: unknown })?.confirmPassword === "string" &&
      (p.value as { confirmPassword: string }).confirmPassword.length > 0,
  });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password: newPassword, confirmPassword: z.string({ error: "required" }) })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    error: "passwordMismatch",
    when: (p) => typeof (p.value as { confirmPassword?: unknown })?.confirmPassword === "string" &&
      (p.value as { confirmPassword: string }).confirmPassword.length > 0,
  });

/** Flattens zod issues to { field: firstErrorCode }. */
export function fieldErrors(error: z.ZodError): Record<string, AuthErrorCode> {
  const out: Record<string, AuthErrorCode> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = (issue.message as AuthErrorCode) || "unknown";
  }
  return out;
}

/** Maps Supabase auth errors to our codes without leaking details. */
export function mapSupabaseError(err: { code?: string; status?: number; message?: string }): AuthErrorCode {
  const code = err.code ?? "";
  if (code === "invalid_credentials") return "invalidCredentials";
  if (code === "email_not_confirmed") return "emailNotConfirmed";
  if (code === "user_already_exists" || code === "email_exists") return "emailTaken";
  if (code === "weak_password") return "passwordWeak";
  if (code.startsWith("over_") || err.status === 429) return "rateLimited";
  if (code === "session_not_found" || code === "otp_expired" || code === "bad_jwt") return "sessionExpired";
  if (code === "same_password") return "passwordWeak";
  return "unknown";
}

/** Only allow same-site relative redirects like "/ar/dashboard". */
export function safeNextPath(next: unknown, fallback: string): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 512) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\r\n\t]/.test(next)) return fallback;
  return next;
}
