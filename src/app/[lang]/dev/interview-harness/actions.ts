"use server";
import { resumeDocSchema } from "@/lib/resume/schema";
import { buildInterviewPlan } from "@/lib/interview/questions";

const DOC = resumeDocSchema.parse({
  title: "سيرة",
  locale: "ar",
  target_job_title: "محاسب",
  personal: { full_name: "عبدالله" },
  experience: [
    {
      company: "شركة الأفق",
      job_title: "محاسب",
      start_date: "2021-01-01",
      is_current: true,
      responsibilities: "متابعة طلبات الشراء ومطابقة الكميات مع الفواتير\nإعداد التقارير المالية الشهرية",
      achievements: "خفض وقت الإقفال الشهري من 10 أيام إلى 6 أيام",
    },
  ],
  skills: [{ name: "Excel", category: "technical" }],
});

/** Test-only: the real engine on a fixed sample resume, no auth, nothing stored. */
export async function harnessPrepare(fd: FormData) {
  if (process.env.E2E_HARNESS !== "1") return { ok: false as const, error: "auth" as const };
  const plan = buildInterviewPlan(DOC, String(fd.get("jobText") ?? ""), { jobTitle: String(fd.get("jobTitle") ?? ""), company: String(fd.get("company") ?? "") });
  return { ok: true as const, plan, resumeId: "00000000-0000-4000-8000-0000000000aa" };
}
