import Link from "next/link";
import { Suspense } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { ButtonLink } from "@/components/ui/button-link";
import { LanguageSwitcher } from "./language-switcher";

export function SiteHeader({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href={`/${lang}`} className="flex min-w-0 items-center gap-2 font-bold text-navy-900">
          <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-navy-900 text-sm text-white">
            CV
          </span>
          <span className="truncate text-sm sm:text-base">{dict.meta.siteName}</span>
        </Link>

        <nav aria-label={dict.nav.menu} className="hidden items-center gap-1 text-sm font-medium md:flex">
          <Link href={`/${lang}/ats-check`} className="rounded-lg px-3 py-2 text-navy-800 hover:bg-surface">{dict.nav.freeCheck}</Link>
          <Link href={`/${lang}/guides`} className="rounded-lg px-3 py-2 text-navy-800 hover:bg-surface">{dict.nav.guides}</Link>
          <Link href={`/${lang}/templates`} className="rounded-lg px-3 py-2 text-navy-800 hover:bg-surface">{dict.nav.templates}</Link>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Suspense fallback={null}>
            <LanguageSwitcher current={lang} label={dict.nav.switchLanguage} />
          </Suspense>
          <span className="hidden sm:block">
            <ButtonLink href={`/${lang}/login`} variant="ghost">
              {dict.nav.login}
            </ButtonLink>
          </span>
          <ButtonLink href={`/${lang}/register`} className="whitespace-nowrap px-3 sm:px-5">
            {dict.nav.register}
          </ButtonLink>
        </div>
      </div>
    </header>
  );
}
