import { NextResponse, type NextRequest } from "next/server";
import { isLocale, matchLocale, type Locale } from "@/i18n/config";
import { updateSession } from "@/lib/supabase/proxy";

const LOCALE_COOKIE = "locale";

/** Path prefixes (after the locale) that need a signed-in user. */
const PROTECTED = ["/dashboard", "/resumes", "/ats", "/cover-letters", "/applications", "/interview", "/profile", "/settings", "/admin"];
/** Guest-only pages: signed-in users are sent to their dashboard. */
const GUEST_ONLY = ["/login", "/register", "/forgot-password"];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const first = pathname.split("/")[1];

  // 1) Ensure every page URL carries a locale prefix.
  if (!isLocale(first)) {
    const cookieLocale = request.cookies.get(LOCALE_COOKIE)?.value;
    const locale: Locale = isLocale(cookieLocale)
      ? cookieLocale
      : matchLocale(request.headers.get("accept-language"));
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  // 2) Refresh the Supabase session.
  const base = NextResponse.next({ request });
  const { response, user } = await updateSession(request, base);
  response.cookies.set(LOCALE_COOKIE, first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });

  // 3) Guard private areas (authorisation is re-checked on the server too).
  const rest = pathname.slice(first.length + 1) || "/";
  if (!user && PROTECTED.some((p) => rest === p || rest.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = `/${first}/login`;
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  if (user && GUEST_ONLY.includes(rest)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${first}/dashboard`;
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // Skip Next internals, API routes, metadata files and static assets.
    "/((?!_next/|api/|auth/|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|txt|xml)$).*)",
  ],
};
