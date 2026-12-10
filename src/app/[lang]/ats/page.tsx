import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { listResumes } from "@/lib/resume/queries";
import { listAnalyses } from "@/lib/ats/queries";
import { formatDateTime } from "@/lib/format";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { AtsForm } from "@/components/ats/ats-form";
import { ScoreBadge } from "@/components/ats/score";

export async function generateMetadata({ params }: PageProps<"/[lang]/ats">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).ats.title, robots: { index: false } };
}

export default async function AtsPage({ params }: PageProps<"/[lang]/ats">) {
  const { lang, dict } = await resolveLang(params);
  await requireUser(lang, "/ats");
  const t = dict.ats;
  const [resumes, history] = await Promise.all([listResumes(), listAnalyses(10)]);

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="ats" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{t.title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">{t.subtitle}</p>
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <section className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
            <AtsForm lang={lang} t={t} resumes={resumes.map((r) => ({ id: r.id, title: r.title }))} />
          </section>
          <section>
            <h2 className="font-semibold text-navy-900">{t.history}</h2>
            {history.length === 0 ? (
              <p className="mt-3 text-sm text-muted">{t.noHistory}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {history.map((h) => (
                  <li key={h.id}>
                    <Link href={`/${lang}/ats/${h.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-white p-3 hover:bg-surface">
                      <ScoreBadge score={h.score} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-navy-900">{h.job_title || h.company || t.report.job}</span>
                        <span className="block truncate text-xs text-muted">{h.file_name ?? t.sourceBuilder} · {formatDateTime(h.created_at, lang)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
