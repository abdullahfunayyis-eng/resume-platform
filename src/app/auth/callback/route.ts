import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { defaultLocale, isLocale } from "@/i18n/config";
import { safeNextPath } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/server";

/**
 * Landing point for links in Supabase emails (sign-up confirmation, password reset).
 * Supports both the PKCE `code` flow and the `token_hash` flow. The templates in
 * supabase/templates use token_hash, which (unlike `code`) also works when the link
 * is opened in another browser or device, e.g. the Gmail app.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  // Email templates pass ?lang= from the user's saved locale, so links work on any device.
  const linkLocale = searchParams.get("lang");
  const cookieLocale = request.cookies.get("locale")?.value;
  const lang = isLocale(linkLocale) ? linkLocale : isLocale(cookieLocale) ? cookieLocale : defaultLocale;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNextPath(searchParams.get("next"), defaultDestination(lang, type));

  const supabase = await createClient();

  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }

  const target = ok ? next : `/${lang}/login?error=link`;
  const res = NextResponse.redirect(new URL(target, origin));
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

function defaultDestination(lang: string, type: EmailOtpType | null): string {
  if (type === "recovery") return `/${lang}/reset-password`;
  if (type === "email_change") return `/${lang}/settings`;
  return `/${lang}/dashboard`;
}
