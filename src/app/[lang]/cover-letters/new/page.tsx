import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { listResumes } from "@/lib/resume/queries";
import { createCoverLetter } from "@/lib/assistant/actions";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FormAlert } from "@/components/auth/fields";
import { PendingSubmit } from "@/components/ui/pending-submit";
import { buttonClasses } from "@/components/ui/button-link";

export async function generateMetadata({ params }: PageProps<"/[lang]/cover-letters/new">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).letters.newTitle, robots: { index: false } };
}

const field = "block w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-base text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);

export default async function NewLetterPage({ params, searchParams }: PageProps<"/[lang]/cover-letters/new">) {
  const { lang, dict } = await resolveLang(params);
  await requireUser(lang, "/cover-letters/new");
  const t = dict.letters;
  const sp = await searchParams;
  const resumes = await listResumes();
  const jobId = uuid(sp.job);
  const job = jobId ? (await (await createClient()).from("job_descriptions").select("title, company, content").eq("id", jobId).maybeSingle()).data : null;
  const preResume = uuid(sp.resume);
  const err = typeof sp.error === "string" && sp.error in t.errors ? t.errors[sp.error as keyof typeof t.errors] : null;

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="coverLetters" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{t.newTitle}</h1>
        <p className="mt-1 text-sm text-muted">{t.newSubtitle}</p>
        {err && <div className="mt-4"><FormAlert tone="error">{err}</FormAlert></div>}
        {resumes.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-line bg-white p-5">
            <p className="text-sm text-navy-800">{t.noResumes}</p>
            <Link href={`/${lang}/resumes`} className={`${buttonClasses("primary")} mt-4`}>{t.createResume}</Link>
          </div>
        ) : (
          <form action={createCoverLetter} className="mt-6 space-y-5 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
            <input type="hidden" name="lang" value={lang} />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-navy-900">
                {t.resume}
                <select name="resumeId" defaultValue={preResume ?? resumes[0].id} className={`${field} mt-1.5`}>
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>{r.title}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-navy-900">
                {t.letterLanguage}
                <select name="letterLocale" defaultValue="" className={`${field} mt-1.5`}>
                  <option value="">{lang === "ar" ? "لغة السيرة" : "Resume language"}</option>
                  <option value="ar">العربية</option>
                  <option value="en">English</option>
                </select>
              </label>
              <label className="block text-sm font-medium text-navy-900">
                {t.company}
                <input name="company" dir="auto" maxLength={150} defaultValue={job?.company ?? ""} className={`${field} mt-1.5`} />
              </label>
              <label className="block text-sm font-medium text-navy-900">
                {t.jobTitle}
                <input name="jobTitle" dir="auto" maxLength={150} defaultValue={job?.title ?? ""} className={`${field} mt-1.5`} />
              </label>
            </div>
            <label className="block text-sm font-medium text-navy-900">
              {t.jobText}
              <textarea name="jobText" dir="auto" rows={7} maxLength={20000} defaultValue={job?.content ?? ""} className={`${field} mt-1.5`} />
              <span className="mt-1 block text-xs font-normal text-muted">{t.jobTextHint}</span>
            </label>
            <p className="text-xs text-muted">{t.otherLanguageNote}</p>
            <PendingSubmit pendingLabel={t.generating}>{t.generate}</PendingSubmit>
          </form>
        )}
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
