import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { listResumes } from "@/lib/resume/queries";
import { prepareInterview } from "@/lib/interview/actions";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { InterviewPrep } from "@/components/interview/interview-prep";

export async function generateMetadata({ params }: PageProps<"/[lang]/interview">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).interview.title, robots: { index: false } };
}

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);

export default async function InterviewPage({ params, searchParams }: PageProps<"/[lang]/interview">) {
  const { lang, dict } = await resolveLang(params);
  await requireUser(lang, "/interview");
  const sp = await searchParams;
  const resumes = await listResumes();

  // Prefill from an application (?application=) or an ATS report (?analysis=)
  const initial: { resumeId?: string; jobTitle?: string; company?: string; jobText?: string } = {};
  const supabase = await createClient();
  let jdId: string | null = null;
  const appId = uuid(sp.application);
  const analysisId = uuid(sp.analysis);
  if (appId) {
    const { data: a } = await supabase.from("job_applications").select("resume_id, job_title, company, job_description_id").eq("id", appId).maybeSingle();
    if (a) {
      initial.resumeId = a.resume_id ?? undefined;
      initial.jobTitle = a.job_title;
      initial.company = a.company;
      jdId = a.job_description_id;
    }
  } else if (analysisId) {
    const { data: a } = await supabase.from("ats_analyses").select("resume_id, job_description_id").eq("id", analysisId).maybeSingle();
    if (a) {
      initial.resumeId = a.resume_id ?? undefined;
      jdId = a.job_description_id;
    }
  }
  if (jdId) {
    const { data: jd } = await supabase.from("job_descriptions").select("title, company, content").eq("id", jdId).maybeSingle();
    if (jd) {
      initial.jobText = jd.content;
      initial.jobTitle ||= jd.title ?? undefined;
      initial.company ||= jd.company ?? undefined;
    }
  }

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="interview" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{dict.interview.title}</h1>
        <p className="mt-1 text-sm text-muted">{dict.interview.subtitle}</p>
        <InterviewPrep lang={lang} t={dict.interview} resumes={resumes.map((r) => ({ id: r.id, title: r.title }))} initial={initial} prepare={prepareInterview} />
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
