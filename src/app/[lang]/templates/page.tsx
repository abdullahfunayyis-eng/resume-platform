import type { Metadata } from "next";
import { pageAlternates } from "@/lib/seo";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { getCurrentUser } from "@/lib/auth/session";
import { createResume } from "@/lib/resume/actions";
import { getTemplates } from "@/lib/resume/queries";
import { sampleResume } from "@/lib/resume/sample";
import { isSupabaseConfigured } from "@/lib/env";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { ButtonLink, buttonClasses } from "@/components/ui/button-link";
import { ResumeSheet } from "@/components/resume/resume-sheet";
import { FormAlert } from "@/components/auth/fields";

export async function generateMetadata({ params }: PageProps<"/[lang]/templates">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = (await getDictionary(lang)).templates;
  return { title: t.title, description: t.subtitle, alternates: pageAlternates(lang, "/templates") };
}

export default async function TemplatesPage({ params }: PageProps<"/[lang]/templates">) {
  const { lang, dict } = await resolveLang(params);
  const t = dict.templates;
  const configured = isSupabaseConfigured();
  const [templates, user] = configured ? await Promise.all([getTemplates(), getCurrentUser()]) : [[], null];
  const sample = sampleResume[lang];

  return (
    <>
      <SiteHeader lang={lang} dict={dict} />
      <main className="flex-1">
        <section className="bg-gradient-to-b from-brand-50 to-white">
          <div className="mx-auto max-w-6xl px-4 py-12 text-center sm:py-16">
            <h1 className="text-3xl font-bold text-navy-900 sm:text-4xl">{t.title}</h1>
            <p className="mx-auto mt-4 max-w-2xl text-muted">{t.subtitle}</p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-6">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-semibold text-navy-900">{t.rulesTitle}</h2>
            <ul className="mt-3 grid gap-2 text-sm text-navy-800 sm:grid-cols-2">
              {t.rules.map((r) => (
                <li key={r} className="flex gap-2">
                  <span aria-hidden className="text-brand-600">✓</span>
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-8">
          {!configured && <FormAlert tone="info">{dict.auth.notConfigured}</FormAlert>}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((tpl) => (
              <article key={tpl.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
                <div className="h-[300px] overflow-hidden bg-surface p-3" aria-hidden>
                  <ResumeSheet doc={sample} config={tpl.config} zoom={0.4} label={t.example} />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h2 className="text-lg font-semibold text-navy-900">{lang === "ar" ? tpl.name_ar : tpl.name_en}</h2>
                  <p className="mt-1 flex-1 text-sm leading-relaxed text-muted">
                    {lang === "ar" ? tpl.description_ar : tpl.description_en}
                  </p>
                  {user ? (
                    <form action={createResume} className="mt-4">
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="resumeLocale" value={lang} />
                      <input type="hidden" name="template" value={tpl.slug} />
                      <button type="submit" className={buttonClasses("primary", "w-full")}>{t.use}</button>
                    </form>
                  ) : (
                    <ButtonLink href={`/${lang}/register`} className="mt-4 w-full">{t.use}</ButtonLink>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
