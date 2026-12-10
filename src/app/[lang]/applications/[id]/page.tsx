import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { getApplication } from "@/lib/applications/queries";
import { deleteApplication, saveApplication } from "@/lib/applications/actions";
import { listResumes } from "@/lib/resume/queries";
import { listLetters } from "@/lib/assistant/letters-queries";
import { formatDateTime } from "@/lib/format";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FormAlert } from "@/components/auth/fields";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { ApplicationForm } from "@/components/applications/application-form";
import { STATUS_STYLE } from "@/components/applications/status-select";

export async function generateMetadata({ params }: PageProps<"/[lang]/applications/[id]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).applications.form.editTitle, robots: { index: false } };
}

export default async function ApplicationPage({ params }: PageProps<"/[lang]/applications/[id]">) {
  const { lang, dict } = await resolveLang(params);
  const { id } = await params;
  await requireUser(lang, `/applications/${id}`);
  const t = dict.applications;
  const [app, resumes, letters] = await Promise.all([getApplication(id), listResumes(), listLetters()]);
  const back = lang === "ar" ? "→" : "←";

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="applications" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
        <Link href={`/${lang}/applications`} className="text-sm font-medium text-brand-700 hover:underline">{back} {t.title}</Link>
        {!app ? (
          <div className="mt-4"><FormAlert tone="error">{dict.letters.notFound}</FormAlert></div>
        ) : (
          <>
            <h1 className="mb-5 mt-2 text-2xl font-bold text-navy-900" dir="auto">{app.job_title} — {app.company}</h1>
            <div className="mb-5 flex flex-wrap gap-2 text-sm">
              {app.job_url && <a href={app.job_url} target="_blank" rel="noopener noreferrer nofollow" className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold text-brand-700">↗ {t.form.openLink}</a>}
              <Link href={`/${lang}/interview?application=${app.id}`} className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold text-brand-700">🎤 {dict.interview.cta}</Link>
              {app.analysis_id && <Link href={`/${lang}/ats/${app.analysis_id}`} className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold text-brand-700">{t.form.viewReport}</Link>}
            </div>
            <ApplicationForm
              lang={lang}
              t={t}
              action={saveApplication}
              initial={{ ...app }}
              resumes={resumes.map((r) => ({ id: r.id, title: r.title }))}
              letters={letters.map((l) => ({ id: l.id, title: l.title }))}
            />
            {app.history.length > 0 && (
              <section className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-sm">
                <h2 className="font-semibold text-navy-900">{t.form.history}</h2>
                <ol className="mt-3 space-y-2 border-s-2 border-line ps-4">
                  {app.history.map((h, i) => (
                    <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[h.status]}`}>{t.status[h.status]}</span>
                      <span className="text-xs text-muted">{formatDateTime(h.created_at, lang)}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            <form action={deleteApplication} className="mt-6">
              <input type="hidden" name="lang" value={lang} />
              <input type="hidden" name="id" value={app.id} />
              <ConfirmSubmit message={t.form.confirmDelete} className="rounded-lg px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">{t.form.delete}</ConfirmSubmit>
            </form>
          </>
        )}
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
