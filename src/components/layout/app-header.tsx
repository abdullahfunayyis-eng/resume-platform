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
