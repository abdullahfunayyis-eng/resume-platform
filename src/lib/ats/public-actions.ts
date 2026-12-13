"use server";

import { allow, clientIp } from "@/lib/rate-limit";
import type { AnalysisReport } from "./queries";
import { analyzeResume } from "./engine";
import { extractResumeText, type ExtractError } from "./extract";
import { normalizeResumeInput } from "./public-input";

export type PublicCheckState = {
  status: "idle" | "error" | "done";
  error?: ExtractError | "job_short" | "job_long" | "resume_short" | "resume_long" | "rate_limited";
  values?: { jobTitle: string; jobText: string; source: "upload" | "paste"; resumeText: string };
  report?: AnalysisReport;
  attempt?: number;
};

/** Per IP: 10 free checks per hour (signed-in users have their own, saved analyses). */
const LIMIT = 10;

/**
 * Free ATS check for visitors. Runs the same local engine as the signed-in analyzer,
 * but NOTHING is stored or logged: no database rows, no file kept, no text in logs.
 * The result is returned to the visitor's browser only.
 */
export async function runPublicAtsCheck(_prev: PublicCheckState, formData: FormData): Promise<PublicCheckState> {
  const source = formData.get("source") === "paste" ? "paste" : "upload";
  const values = {
    jobTitle: String(formData.get("jobTitle") ?? "").trim().slice(0, 150),
    jobText: String(formData.get("jobText") ?? "").trim(),
    source,
    resumeText: source === "paste" ? String(formData.get("resumeText") ?? "").trim() : "",
  } as const;
  const attempt = Date.now();
  const fail = (error: PublicCheckState["error"]): PublicCheckState => ({ status: "error", error, values: { ...values }, attempt });

  if (values.jobText.length < 50) return fail("job_short");
  if (values.jobText.length > 20000) return fail("job_long");
  if (source === "paste" && values.resumeText.length < 200) return fail("resume_short");
  if (source === "paste" && values.resumeText.length > 30000) return fail("resume_long");
  if (!allow("public-ats", await clientIp(), LIMIT, 3_600_000)) return fail("rate_limited");

  let text: string;
  let fileType: "pdf" | "docx" | undefined;
  let fileName: string | null = null;
  if (source === "paste") {
    text = normalizeResumeInput(values.resumeText);
  } else {
    const file = formData.get("file");
    const extracted = await extractResumeText(file instanceof File ? file : null);
    if (!extracted.ok) return fail(extracted.error);
    text = extracted.text;
    fileType = extracted.fileType;
    fileName = (file as File).name.replace(/[\\/\r\n]/g, "_").slice(-120);
  }

  const res = analyzeResume({ text, source: "upload", fileType }, { text: values.jobText, title: values.jobTitle || undefined });
  return {
    status: "done",
    // keep the job ad so "check again" can reuse it; never echo the resume text back
    values: { jobTitle: values.jobTitle, jobText: values.jobText, source, resumeText: "" },
    attempt,
    report: {
      id: "public",
      score: res.score,
      created_at: new Date(attempt).toISOString(),
      source: "upload",
      file_name: fileName,
      job_title: values.jobTitle || null,
      company: null,
      resume_id: null,
      job_description_id: null,
      engine_version: res.engineVersion,
      criteria: res.criteria,
      strengths: res.strengths,
      weaknesses: res.weaknesses,
      recommendations: res.recommendations,
      keywords: res.keywords.map((k) => ({ keyword: k.term, category: k.category, found: k.found, weight: k.weight })),
    },
  };
}
