"use server";

import { getCurrentUser } from "@/lib/auth/session";
import { getResumeDoc } from "@/lib/resume/queries";
import { createClient } from "@/lib/supabase/server";
import { allow } from "@/lib/rate-limit";
import { buildInterviewPlan, type InterviewPlan } from "./questions";

export type PrepareResult = { ok: true; plan: InterviewPlan; resumeId: string } | { ok: false; error: "auth" | "resume" | "rate_limited" };

/** Builds the question set from the user's own resume (RLS) and the pasted job ad. Nothing is stored. */
export async function prepareInterview(formData: FormData): Promise<PrepareResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  if (!allow("interview", user.id, 60, 3_600_000)) return { ok: false, error: "rate_limited" };
  const resumeId = String(formData.get("resumeId") ?? "");
  const source = /^[0-9a-f-]{36}$/i.test(resumeId) ? await getResumeDoc(resumeId) : null;
  if (!source) return { ok: false, error: "resume" };
  const plan = buildInterviewPlan(source.doc, String(formData.get("jobText") ?? "").slice(0, 20000), {
    jobTitle: String(formData.get("jobTitle") ?? ""),
    company: String(formData.get("company") ?? ""),
  });
  const supabase = await createClient();
  await supabase.from("activity_logs").insert({ user_id: user.id, action: "interview.prepared", entity_type: "resume", entity_id: resumeId }).then(() => undefined, () => undefined);
  return { ok: true, plan, resumeId };
}
