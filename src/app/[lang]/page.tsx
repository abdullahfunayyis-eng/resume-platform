import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageAlternates } from "@/lib/seo";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { getSiteUrl } from "@/lib/env";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { ButtonLink } from "@/components/ui/button-link";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { alternates: pageAlternates(lang, "") };
}

export default async function HomePage({ params, searchParams }: PageProps<"/[lang]">) {
  const { lang } = await params;
  const sp = await searchParams;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.home;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: dict.meta.siteName,
    url: `${getSiteUrl()}/${lang}`,
    description: dict.meta.description,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: lang,
    offers: { "@type": "Offer", price: "0", priceCurrency: "SAR" },
  };

  return (
    <>
      <SiteHeader lang={lang} dict={dict} />
      <main className="flex-1">
        {sp.account === "deleted" && (
          <div className="mx-auto max-w-3xl px-4 pt-6">
            <p role="status" className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-900">{dict.settings.deletedNotice}</p>
          </div>
        )}
        {/* Hero */}
        <section className="bg-gradient-to-b from-brand-50 to-white">
          <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:py-24">
            <span className="inline-block rounded-full bg-white px-4 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
              {t.badge}
            </span>
            <h1 className="mx-auto mt-6 max-w-3xl text-3xl font-bold leading-tight text-navy-900 sm:text-5xl">
              {t.heroTitle}
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              {t.heroSubtitle}
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <ButtonLink href={`/${lang}/register`} className="w-full sm:w-auto">
                {t.ctaPrimary}
              </ButtonLink>
              <ButtonLink href={`/${lang}/ats-check`} variant="secondary" className="w-full sm:w-auto">
                {t.ctaSecondary}
              </ButtonLink>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-center text-2xl font-bold text-navy-900 sm:text-3xl">{t.featuresTitle}</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {t.features.map((f) => (
              <article key={f.title} className="rounded-2xl border border-line bg-white p-6 shadow-sm">
                <h3 className="font-semibold text-navy-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Steps */}
        <section className="bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 className="text-center text-2xl font-bold text-navy-900 sm:text-3xl">{t.stepsTitle}</h2>
            <ol className="mt-10 grid gap-5 sm:grid-cols-3">
              {t.steps.map((step, i) => (
                <li key={step} className="rounded-2xl bg-white p-6 text-center shadow-sm">
                  <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-navy-900 font-bold text-white">
                    {i + 1}
                  </span>
                  <p className="mt-4 font-medium text-navy-900">{step}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Disclaimer */}
        <section className="mx-auto max-w-3xl px-4 py-12">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 p-6">
            <h2 className="font-semibold text-navy-900">{t.disclaimerTitle}</h2>
            <p className="mt-2 text-sm leading-relaxed text-navy-800">{t.disclaimer}</p>
          </div>
        </section>

        {/* Final CTA */}
        <section className="bg-navy-900">
          <div className="mx-auto max-w-6xl px-4 py-14 text-center text-white">
            <h2 className="text-2xl font-bold sm:text-3xl">{t.finalCtaTitle}</h2>
            <p className="mt-3 text-white/80">{t.finalCtaBody}</p>
            <ButtonLink href={`/${lang}/register`} className="mt-6">
              {t.ctaPrimary}
            </ButtonLink>
          </div>
        </section>
      </main>
      <SiteFooter lang={lang} dict={dict} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
