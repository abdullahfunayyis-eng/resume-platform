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
        <Link href={`/${lang}`} className="flex items-center gap-2 font-bold text-navy-900">
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-navy-900 text-sm text-white">
            CV
          </span>
          <span>{dict.meta.siteName}</span>
        </Link>

        <div className="flex items-center gap-2">
          <Suspense fallback={null}>
            <LanguageSwitcher current={lang} label={dict.nav.switchLanguage} />
          </Suspense>
          <ButtonLink href={`/${lang}/login`} variant="ghost" className="hidden sm:inline-flex">
            {dict.nav.login}
          </ButtonLink>
          <ButtonLink href={`/${lang}/register`}>{dict.nav.register}</ButtonLink>
        </div>
      </div>
    </header>
  );
}
