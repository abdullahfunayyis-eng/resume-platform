import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { resolveLang } from "@/i18n/page-helpers";
import { GUIDES, getGuide, readMinutes } from "@/content/guides";
import { fill } from "@/lib/ats/format-note";
import { getSiteUrl } from "@/lib/env";
import { formatDate } from "@/lib/format";
import { jsonLd } from "@/lib/seo";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { ButtonLink } from "@/components/ui/button-link";
import { GuideBlock } from "@/components/guides/guide-body";
import { AdSlot } from "@/components/ads/ad-slot";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ lang: "ar", slug: g.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/guides/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const g = getGuide(slug);
  if (!isLocale(lang) || !g) return {};
  const url = `/ar/guides/${g.slug}`;
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: url, languages: { ar: url, "x-default": url } },
    openGraph: { type: "article", title: g.title, description: g.description, url, locale: "ar_SA", modifiedTime: g.updated, images: [{ url: "/og-ar.png", width: 1200, height: 630 }] },
    // Drafts stay out of search results until the site owner reviews them.
    robots: g.reviewed ? undefined : { index: false, follow: true },
  };
}

export default async function GuidePage({ params }: PageProps<"/[lang]/guides/[slug]">) {
  const { slug } = await params;
  const g = getGuide(slug);
  if (!g) notFound();
  const { lang, dict } = await resolveLang(params);
  if (lang !== "ar") permanentRedirect(`/ar/guides/${g.slug}`); // guides are Arabic-only for now
  const t = dict.guides;
  const base = getSiteUrl();
  const related = g.related.map(getGuide).filter((x): x is NonNullable<typeof x> => !!x);
  const mid = Math.min(2, g.sections.length);
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: g.title,
      description: g.description,
      inLanguage: "ar",
      dateModified: g.updated,
      mainEntityOfPage: `${base}/ar/guides/${g.slug}`,
      author: { "@type": "Organization", name: dict.meta.siteName, url: `${base}/ar` },
      publisher: { "@type": "Organization", name: dict.meta.siteName, url: `${base}/ar` },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: t.home, item: `${base}/ar` },
        { "@type": "ListItem", position: 2, name: t.title, item: `${base}/ar/guides` },
        { "@type": "ListItem", position: 3, name: g.title, item: `${base}/ar/guides/${g.slug}` },
      ],
    },
  ];

  return (
    <>
      <SiteHeader lang={lang} dict={dict} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <nav aria-label="breadcrumb" className="text-sm text-muted">
          <Link href="/ar" className="hover:text-navy-900">{t.home}</Link>
          <span aria-hidden className="mx-2">/</span>
          <Link href="/ar/guides" className="hover:text-navy-900">{t.title}</Link>
        </nav>
        {!g.reviewed && <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">{t.draft}</p>}
        <article className="mt-4">
          <h1 className="text-2xl font-bold leading-snug text-navy-900 sm:text-3xl">{g.title}</h1>
          <p className="mt-3 text-sm text-muted">
            {t.updated}: <time dateTime={g.updated}>{formatDate(g.updated, "ar")}</time> · {fill(t.readTime, { n: String(readMinutes(g)) })}
          </p>
          <p className="mt-6 text-lg leading-loose text-navy-800">{g.intro}</p>

          <nav aria-labelledby="toc" className="mt-6 rounded-2xl border border-line bg-surface p-5">
            <h2 id="toc" className="font-semibold text-navy-900">{t.toc}</h2>
            <ol className="mt-3 list-decimal space-y-1 ps-6 text-sm">
              {g.sections.map((s) => (
                <li key={s.id}><a href={`#${s.id}`} className="text-brand-700 underline-offset-4 hover:underline">{s.heading}</a></li>
              ))}
            </ol>
          </nav>

          {g.sections.map((s, i) => (
            <div key={s.id}>
              <section aria-labelledby={s.id} className="mt-10 space-y-4">
                <h2 id={s.id} className="scroll-mt-24 text-xl font-bold text-navy-900">{s.heading}</h2>
                {s.blocks.map((b, j) => <GuideBlock key={j} b={b} />)}
              </section>
              {i === mid - 1 && <AdSlot placement="guide-mid" lang={lang} />}
            </div>
          ))}
        </article>

        <section className="mt-12 rounded-2xl bg-navy-900 p-6 text-white">
          <h2 className="text-xl font-bold">{t.ctaTitle}</h2>
          <p className="mt-2 text-white/80">{t.ctaBody}</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <ButtonLink href="/ar/ats-check">{t.ctaCheck}</ButtonLink>
            <ButtonLink href="/ar/register" variant="secondary">{t.ctaBuild}</ButtonLink>
          </div>
        </section>

        {related.length > 0 && (
          <section className="mt-10">
            <h2 className="text-lg font-bold text-navy-900">{t.related}</h2>
            <ul className="mt-3 space-y-2">
              {related.map((r) => (
                <li key={r.slug}><Link href={`/ar/guides/${r.slug}`} className="text-brand-700 underline-offset-4 hover:underline">{r.title}</Link></li>
              ))}
            </ul>
          </section>
        )}
        <AdSlot placement="guide-end" lang={lang} />
      </main>
      <SiteFooter lang={lang} dict={dict} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
    </>
  );
}
