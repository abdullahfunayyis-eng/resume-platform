import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { GUIDES, readMinutes } from "@/content/guides";
import { fill } from "@/lib/ats/format-note";
import { pageAlternates } from "@/lib/seo";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { AdSlot } from "@/components/ads/ad-slot";

export async function generateMetadata({ params }: PageProps<"/[lang]/guides">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = (await getDictionary(lang)).guides;
  return { title: t.metaTitle, description: t.metaDescription, alternates: pageAlternates(lang, "/guides") };
}

export default async function GuidesIndex({ params }: PageProps<"/[lang]/guides">) {
  const { lang, dict } = await resolveLang(params);
  const t = dict.guides;
  return (
    <>
      <SiteHeader lang={lang} dict={dict} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{t.title}</h1>
        <p className="mt-2 max-w-3xl leading-relaxed text-muted">{t.subtitle}</p>
        {lang === "en" && <p className="mt-3 text-sm text-muted">These guides are currently available in Arabic.</p>}
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {GUIDES.map((g) => (
            <li key={g.slug} className="flex flex-col rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:border-brand-200">
              <h2 className="text-lg font-bold leading-snug text-navy-900" lang="ar" dir="rtl">
                <Link href={`/ar/guides/${g.slug}`} className="hover:text-brand-700">{g.title}</Link>
              </h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted" lang="ar" dir="rtl">{g.description}</p>
              <p className="mt-3 text-xs text-muted">{fill(t.readTime, { n: String(readMinutes(g)) })}</p>
            </li>
          ))}
        </ul>
        <AdSlot placement="guides-index" lang={lang} />
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
