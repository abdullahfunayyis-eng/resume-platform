import Link from "next/link";
import { Suspense } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { signOut } from "@/lib/auth/actions";
import { LanguageSwitcher } from "./language-switcher";

type NavKey = "dashboard" | "resumes" | "ats" | "coverLetters" | "applications" | "interview" | "templates";

export function AppHeader({ lang, dict, active }: { lang: Locale; dict: Dictionary; active?: NavKey }) {
  const items: { key: NavKey; href: string }[] = [
    { key: "dashboard", href: `/${lang}/dashboard` },
    { key: "resumes", href: `/${lang}/resumes` },
    { key: "ats", href: `/${lang}/ats` },
    { key: "coverLetters", href: `/${lang}/cover-letters` },
    { key: "applications", href: `/${lang}/applications` },
    { key: "interview", href: `/${lang}/interview` },
    { key: "templates", href: `/${lang}/templates` },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur print:hidden">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href={`/${lang}/dashboard`} className="flex min-w-0 items-center gap-2 font-bold text-navy-900">
          <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-navy-900 text-sm text-white">CV</span>
          <span className="hidden truncate sm:inline">{dict.meta.siteName}</span>
        </Link>
        <nav aria-label={dict.app.menu} className="flex min-w-0 items-center gap-1 overflow-x-auto text-sm">
          {items.map((i) => (
            <Link
              key={i.key}
              href={i.href}
              aria-current={active === i.key ? "page" : undefined}
              className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-medium ${active === i.key ? "bg-brand-50 text-brand-700" : "text-navy-800 hover:bg-surface"}`}
            >
              {dict.app[i.key]}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <Link href={`/${lang}/settings`} aria-label={dict.settings.nav} title={dict.settings.nav} className="grid h-9 w-9 place-items-center rounded-lg text-navy-800 hover:bg-surface">
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </Link>
          <Suspense fallback={null}>
            <LanguageSwitcher current={lang} label={dict.nav.switchLanguage} />
          </Suspense>
          <form action={signOut} className="hidden sm:block">
            <input type="hidden" name="lang" value={lang} />
            <button type="submit" className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-navy-800 hover:bg-surface">
              {dict.app.signOut}
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
