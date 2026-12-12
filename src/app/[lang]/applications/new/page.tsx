import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { listResumes } from "@/lib/resume/queries";
import { listLetters } from "@/lib/assistant/letters-queries";
import { guessJobTitle } from "@/lib/ats/engine";
import { saveApplication } from "@/lib/applications/actions";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { ApplicationForm, type ApplicationDefaults } from "@/components/applications/application-form";
import { riyadhDate } from "@/lib/applications/schema";

export async function generateMetadata({ params }: PageProps<"/[lang]/applications/new">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).applications.form.newTitle, robots: { index: false } };
}

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);

export default async function NewApplicationPage({ params, searchParams }: PageProps<"/[lang]/applications/new">) {
  const { lang, dict } = await resolveLang(params);
  await requireUser(lang, "/applications/new");
  const sp = await searchParams;
  const [resumes, letters] = await Promise.all([listResumes(), listLetters()]);

  // Prefill from an ATS report (?analysis=) — the job ad's title/company and the resume analysed.
  const initial: ApplicationDefaults = { status: "applied", applied_on: riyadhDate() };
  const analysisId = uuid(sp.analysis);
  if (analysisId) {
    const supabase = await createClient();
    const { data: a } = await supabase.from("ats_analyses").select("id, resume_id, job_description_id").eq("id", analysisId).maybeSingle();
    if (a) {
      initial.analysis_id = a.id;
      initial.resume_id = a.resume_id;
      initial.job_description_id = a.job_description_id;
      if (a.job_description_id) {
        const { data: jd } = await supabase.from("job_descriptions").select("title, company, content").eq("id", a.job_description_id).maybeSingle();
        initial.job_title = jd?.title || (jd ? guessJobTitle(jd.content) : "");
        initial.company = jd?.company ?? "";
      }
    }
  }

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="applications" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
        <h1 className="mb-5 text-2xl font-bold text-navy-900 sm:text-3xl">{dict.applications.form.newTitle}</h1>
        <ApplicationForm lang={lang} t={dict.applications} action={saveApplication} initial={initial} resumes={resumes.map((r) => ({ id: r.id, title: r.title }))} letters={letters.map((l) => ({ id: l.id, title: l.title }))} />
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
