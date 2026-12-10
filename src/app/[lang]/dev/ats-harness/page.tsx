export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { resolveLang } from "@/i18n/page-helpers";
import { analyzeResume } from "@/lib/ats/engine";
import { JOB_AR, RESUME_AR_UNRELATED, RESUME_AR_GOOD } from "@/lib/ats/engine.test.data";
import { ReportView } from "@/components/ats/report-view";

/** Local browser-test harness for the ATS report. Disabled unless E2E_HARNESS=1. */
export default async function AtsHarness({ params, searchParams }: PageProps<"/[lang]/dev/ats-harness">) {
  if (process.env.E2E_HARNESS !== "1") notFound();
  const { lang, dict } = await resolveLang(params);
  const good = (await searchParams).case !== "bad";
  const res = analyzeResume({ text: good ? RESUME_AR_GOOD : RESUME_AR_UNRELATED, source: "upload", fileType: good ? "docx" : "pdf" }, { text: JOB_AR, title: "محاسب أول" });
  return (
    <ReportView
      lang={lang}
      dict={dict}
      r={{
        id: "00000000-0000-4000-8000-000000000001",
        score: res.score,
        created_at: new Date().toISOString(),
        source: "upload",
        file_name: good ? "سارة.docx" : "خالد.pdf",
        job_title: "محاسب أول",
        company: "شركة مثال",
        resume_id: null,
      job_description_id: null,
        engine_version: res.engineVersion,
        criteria: res.criteria,
        strengths: res.strengths,
        weaknesses: res.weaknesses,
        recommendations: res.recommendations,
        keywords: res.keywords.map((k) => ({ keyword: k.term, category: k.category, found: k.found, weight: k.weight })),
      }}
    />
  );
}
