import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";

export function SiteFooter({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-md">{dict.footer.tagline}</p>
        <nav className="flex flex-wrap gap-4">
          <Link href={`/${lang}/ats-check`} className="hover:text-navy-900">{dict.footer.freeCheck}</Link>
          <Link href={`/${lang}/guides`} className="hover:text-navy-900">{dict.footer.guides}</Link>
          <Link href={`/${lang}/templates`} className="hover:text-navy-900">{dict.nav.templates}</Link>
          <Link href={`/${lang}/privacy`} className="hover:text-navy-900">{dict.footer.privacy}</Link>
          <Link href={`/${lang}/terms`} className="hover:text-navy-900">{dict.footer.terms}</Link>
          <Link href={`/${lang}/contact`} className="hover:text-navy-900">{dict.footer.contact}</Link>
        </nav>
      </div>
      <p className="pb-6 text-center text-xs text-muted">
        © {year} {dict.meta.siteName}. {dict.footer.rights}
      </p>
    </footer>
  );
}
