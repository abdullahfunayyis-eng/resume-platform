import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { getSiteUrl } from "@/lib/env";
import { jsonLd, pageAlternates } from "@/lib/seo";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PublicAtsCheck } from "@/components/ats/public-check";
import { AdSlot } from "@/components/ads/ad-slot";

export async function generateMetadata({ params }: PageProps<"/[lang]/ats-check">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = (await getDictionary(lang)).atsCheck;
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: pageAlternates(lang, "/ats-check"),
    openGraph: { title: t.metaTitle, description: t.metaDescription, url: `/${lang}/ats-check`, images: [{ url: `/og-${lang}.png`, width: 1200, height: 630 }] },
  };
}

export default async function AtsCheckPage({ params }: PageProps<"/[lang]/ats-check">) {
  const { lang, dict } = await resolveLang(params);
  const c = dict.atsCheck;
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: c.h1,
      url: `${getSiteUrl()}/${lang}/ats-check`,
      description: c.metaDescription,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: lang,
      offers: { "@type": "Offer", price: "0", priceCurrency: "SAR" },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: c.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];
  const reportDict = { ats: dict.ats, tailor: dict.tailor, applications: dict.applications, interview: dict.interview, atsCheck: dict.atsCheck, nav: dict.nav };

  return (
    <>
      <SiteHeader lang={lang} dict={dict} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <span className="inline-block rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">{c.badge}</span>
        <h1 className="mt-3 text-2xl font-bold text-navy-900 sm:text-3xl">{c.h1}</h1>
        <p className="mt-2 max-w-3xl leading-relaxed text-muted">{c.intro}</p>

        <section className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <PublicAtsCheck lang={lang} dict={reportDict} />
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-bold text-navy-900">{c.howTitle}</h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            {c.how.map((s, i) => (
              <li key={i} className="rounded-xl border border-line bg-white p-4 text-sm leading-relaxed text-navy-800">
                <span className="mb-2 grid h-7 w-7 place-items-center rounded-full bg-navy-900 text-xs font-bold text-white">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">{dict.ats.report.disclaimer}</p>
        </section>

        <AdSlot placement="ats-check" lang={lang} />

        <section className="mt-10">
          <h2 className="text-xl font-bold text-navy-900">{c.faqTitle}</h2>
          <div className="mt-4 divide-y divide-line rounded-2xl border border-line bg-white">
            {c.faq.map((f) => (
              <details key={f.q} className="group p-4">
                <summary className="cursor-pointer list-none font-semibold text-navy-900 marker:hidden">
                  <span aria-hidden className={`me-2 inline-block text-brand-600 transition ${lang === "ar" ? "group-open:-rotate-90" : "group-open:rotate-90"}`}>{lang === "ar" ? "‹" : "›"}</span>
                  {f.q}
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-sm">
            <Link href={`/${lang}/guides`} className="font-semibold text-brand-700 underline-offset-4 hover:underline">{dict.footer.guides} {lang === "ar" ? "←" : "→"}</Link>
          </p>
        </section>
      </main>
      <SiteFooter lang={lang} dict={dict} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
    </>
  );
}
