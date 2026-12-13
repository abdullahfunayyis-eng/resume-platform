"use server";

import { redirect } from "next/navigation";
import { defaultLocale, isLocale } from "@/i18n/config";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getResumeDoc } from "@/lib/resume/queries";
import { analyzeResume } from "./engine";
import { extractResumeText, prepareForAnalysis, type ExtractError } from "./extract";
import { resumeDocToInput } from "./from-doc";
import type { ResumeInput } from "./types";

export type AtsFormState = {
  status: "idle" | "error";
  error?: ExtractError | "job_short" | "job_long" | "no_resume" | "rate_limited" | "unknown";
  values?: { jobTitle: string; company: string; jobText: string; source: string; resumeId: string };
};

// simple per-instance limit: 20 analyses per user per hour
const hits = new Map<string, number[]>();
function allow(userId: string) {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= 20) return false;
  recent.push(now);
  hits.set(userId, recent);
  return true;
}

export async function runAtsAnalysis(_prev: AtsFormState, formData: FormData): Promise<AtsFormState> {
  const lang = isLocale(String(formData.get("lang"))) ? String(formData.get("lang")) : defaultLocale;
  const values = {
    jobTitle: String(formData.get("jobTitle") ?? "").trim().slice(0, 150),
    company: String(formData.get("company") ?? "").trim().slice(0, 150),
    jobText: String(formData.get("jobText") ?? "").trim(),
    source: String(formData.get("source") ?? "upload"),
    resumeId: String(formData.get("resumeId") ?? ""),
  };
  const fail = (error: AtsFormState["error"]): AtsFormState => ({ status: "error", error, values });

  const user = await getCurrentUser();
  if (!user) redirect(`/${lang}/login?next=${encodeURIComponent(`/${lang}/ats`)}`);
  if (values.jobText.length < 50) return fail("job_short");
  if (values.jobText.length > 20000) return fail("job_long");
  if (!allow(user.id)) return fail("rate_limited");

  let input: ResumeInput;
  let fileName: string | null = null;
  let resumeId: string | null = null;
  if (values.source === "builder") {
    const found = values.resumeId ? await getResumeDoc(values.resumeId) : null; // RLS: own resumes only
    if (!found) return fail("no_resume");
    input = resumeDocToInput(found.doc);
    resumeId = values.resumeId;
  } else {
    const file = formData.get("file");
    const extracted = await extractResumeText(file instanceof File ? file : null);
    if (!extracted.ok) return fail(extracted.error);
    input = { text: prepareForAnalysis(extracted.text, extracted.fileType), source: "upload", fileType: extracted.fileType };
    fileName = (file as File).name.replace(/[\\/\r\n]/g, "_").slice(-255);
  }

  const result = analyzeResume(input, { text: values.jobText, title: values.jobTitle || undefined });
  const supabase = await createClient();
  const jobLocale = (values.jobText.match(/[؀-ۿ]/g) ?? []).length > (values.jobText.match(/[A-Za-z]/g) ?? []).length ? "ar" : "en";

  const { data: jd, error: jdErr } = await supabase
    .from("job_descriptions")
    .insert({ user_id: user.id, title: values.jobTitle || null, company: values.company || null, content: values.jobText, locale: jobLocale })
    .select("id")
    .single();
  if (jdErr || !jd) return fail("unknown");

  const { data: analysis, error: aErr } = await supabase
    .from("ats_analyses")
    .insert({
      user_id: user.id,
      resume_id: resumeId,
      job_description_id: jd.id,
      source: input.source,
      file_name: fileName,
      score: result.score,
      breakdown: { criteria: result.criteria },
      strengths: result.strengths,
      weaknesses: result.weaknesses,
      recommendations: result.recommendations,
      engine_version: result.engineVersion,
    })
    .select("id")
    .single();
  if (aErr || !analysis) return fail("unknown");

  if (result.keywords.length) {
    await supabase.from("ats_keywords").insert(
      result.keywords.map((k) => ({ analysis_id: analysis.id, keyword: k.term.slice(0, 120), category: k.category, found: k.found, weight: k.weight })),
    );
  }
  await supabase
    .from("activity_logs")
    .insert({ user_id: user.id, action: "ats.analysis", entity_type: "ats_analysis", entity_id: analysis.id, metadata: { source: input.source, score: result.score } })
    .then(() => undefined, () => undefined);

  redirect(`/${lang}/ats/${analysis.id}`);
}
