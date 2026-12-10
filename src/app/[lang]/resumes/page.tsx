import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { createResume, deleteResume, duplicateResume } from "@/lib/resume/actions";
import { listResumes } from "@/lib/resume/queries";
import { formatDateTime } from "@/lib/format";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FormAlert } from "@/components/auth/fields";
import { buttonClasses } from "@/components/ui/button-link";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { ExportButtons } from "@/components/resume/export-buttons";

export async function generateMetadata({ params }: PageProps<"/[lang]/resumes">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).resumes.title, robots: { index: false } };
}

export default async function ResumesPage({ params, searchParams }: PageProps<"/[lang]/resumes">) {
  const { lang, dict } = await resolveLang(params);
  await requireUser(lang, "/resumes");
  const sp = await searchParams;
  const t = dict.resumes;
  const resumes = await listResumes();
  const done = typeof sp.done === "string" && sp.done in t.done ? t.done[sp.done as keyof typeof t.done] : null;
  const err = typeof sp.error === "string" && sp.error in t.errors ? t.errors[sp.error as keyof typeof t.errors] : null;

  const NewButtons = (
    <div className="flex flex-wrap gap-2">
      {(["ar", "en"] as const).map((rl) => (
        <form key={rl} action={createResume}>
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="resumeLocale" value={rl} />
          <button type="submit" className={buttonClasses(rl === lang ? "primary" : "secondary")}>
            + {rl === "ar" ? t.newAr : t.newEn}
          </button>
        </form>
      ))}
      <Link href={`/${lang}/resumes/import`} className={buttonClasses("secondary")}>
        ↥ {dict.import.button}
      </Link>
    </div>
  );

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="resumes" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{t.title}</h1>
            <p className="mt-1 text-sm text-muted">{t.subtitle}</p>
          </div>
          {NewButtons}
        </div>

        {(done || err) && (
          <div className="mt-6">
            <FormAlert tone={err ? "error" : "success"}>{err ?? done}</FormAlert>
          </div>
        )}

        {resumes.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
            <p className="text-navy-800">{t.empty}</p>
          </div>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {resumes.map((r) => (
              <li key={r.id} className="flex flex-col rounded-2xl border border-line bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/${lang}/resumes/${r.id}/edit`} className="min-w-0">
                    <h2 className="truncate font-semibold text-navy-900 hover:text-brand-700">{r.title}</h2>
                    {r.target_job_title && <p className="mt-0.5 truncate text-sm text-navy-800">{r.target_job_title}</p>}
                  </Link>
                  <span className="shrink-0 rounded-full bg-surface px-2.5 py-0.5 text-xs font-medium text-muted">
                    {r.locale === "ar" ? t.langAr : t.langEn}
                  </span>
                </div>
                <p className="mt-3 text-xs text-muted">
                  {t.lastEdited}: {formatDateTime(r.updated_at, lang)}
                </p>
                <div className="mt-4">
                  <ExportButtons resumeId={r.id} resumeLocale={r.locale} t={dict.export} compact />
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                  <Link href={`/${lang}/resumes/${r.id}/edit`} className={buttonClasses("primary", "px-4 py-2")}>
                    {t.edit}
                  </Link>
                  <form action={duplicateResume}>
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={r.id} />
                    <button type="submit" className={buttonClasses("secondary", "px-4 py-2")}>{t.duplicate}</button>
                  </form>
                  <form action={deleteResume} className="ms-auto">
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={r.id} />
                    <ConfirmSubmit message={t.confirmDelete} className="rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50">
                      {t.delete}
                    </ConfirmSubmit>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
