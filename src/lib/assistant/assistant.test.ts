import { describe, expect, it } from "vitest";
import { resumeDocSchema } from "@/lib/resume/schema";
import { sampleResume } from "@/lib/resume/sample";
import { JOB_PROCUREMENT_REAL } from "@/lib/ats/engine.test.data";
import { draftCoverLetter } from "./cover-letter";
import { resumeFacts, unsupportedFacts } from "./facts";
import { rewriteBullet, rewriteBullets, splitBullets } from "./rewrite";
import { suggestSkills } from "./skills";
import { article, draftSummary } from "./summary";
import { applyPlan, tailorPlan } from "./tailor";

const AR = resumeDocSchema.parse({
  title: "سيرة",
  locale: "ar",
  target_job_title: "محاسب",
  career_field: "المحاسبة",
  personal: { full_name: "عبدالله محمد", email: "a@example.com", phone: "0555555555", city: "الرياض" },
  experience: [
    {
      company: "شركة الأفق",
      job_title: "محاسب",
      start_date: "2021-01-01",
      is_current: true,
      responsibilities: "مسؤول عن إعداد التقارير المالية الشهرية\nتم تسجيل القيود اليومية على نظام SAP\nمتابعة طلبات الشراء ومطابقة الكميات مع الفواتير",
      achievements: "خفض وقت الإقفال الشهري من 10 أيام إلى 6 أيام",
    },
    { company: "مؤسسة النخبة", job_title: "محاسب مساعد", start_date: "2018-01-01", end_date: "2020-12-01" },
  ],
  education: [{ institution: "جامعة الملك سعود", major: "المحاسبة", degree: "بكالوريوس", graduation_year: "2017" }],
  skills: [
    { name: "Excel", category: "technical" },
    { name: "العمل ضمن فريق", category: "soft" },
    { name: "ضريبة القيمة المضافة", category: "professional" },
  ],
  languages: [
    { language: "العربية", proficiency: "native" },
    { language: "الإنجليزية", proficiency: "advanced" },
  ],
});

describe("fact guard", () => {
  it("flags numbers and names that are not in the resume", () => {
    const src = "Accountant at Horizon Co. since 2021. Excel, SAP.";
    expect(unsupportedFacts(src, "Accountant at Horizon Co. since 2021 using SAP.")).toEqual([]);
    expect(unsupportedFacts(src, "Reduced costs by 30% at Horizon Co.")).toContain("30");
    expect(unsupportedFacts(src, "Expert in Oracle and SAP.")).toContain("Oracle");
    expect(unsupportedFacts(src, "Holds a CPA certificate.")).toContain("CPA");
    // sentence-initial capitals are normal English, not facts
    expect(unsupportedFacts(src, "Prepared reports. Managed ledgers.")).toEqual([]);
    expect(unsupportedFacts("خبرة 5 سنوات", "خبرة ٨ سنوات")).toContain("8");
  });
});

describe("bullet rewriting (removes filler only)", () => {
  it("Arabic", () => {
    expect(rewriteBullet("مسؤول عن إعداد التقارير المالية.", "ar").suggestion).toBe("إعداد التقارير المالية");
    expect(rewriteBullet("تم تسجيل القيود اليومية", "ar").suggestion).toBe("تسجيل القيود اليومية");
    expect(rewriteBullet("قمت بإعداد الميزانية", "ar").suggestion).toBe("إعداد الميزانية");
    expect(rewriteBullet("ساعدت في تنظيم الملفات", "ar").suggestion).toBe("المساهمة في تنظيم الملفات");
  });
  it("English", () => {
    expect(rewriteBullet("Responsible for preparing monthly reports.", "en").suggestion).toBe("Prepared monthly reports");
    expect(rewriteBullet("I managed a team of 4", "en").suggestion).toBe("Managed a team of 4");
    expect(rewriteBullet("helped the audit team", "en").suggestion).toBe("Supported the audit team");
  });
  it("hints at metrics without writing any", () => {
    const r = rewriteBullet("Prepared monthly reports", "en");
    expect(r.notes).toContain("add_metric");
    expect(r.suggestion).not.toMatch(/\d/);
    expect(rewriteBullet("Cut closing time from 10 to 6 days", "en").notes).not.toContain("add_metric");
  });
  it("splits bullets from lines or semicolons", () => {
    expect(splitBullets("- a one\n• b two\n1. c three")).toEqual(["a one", "b two", "c three"]);
    expect(rewriteBullets("مسؤول عن إعداد التقارير المالية الشهرية للإدارة العليا؛ تسجيل القيود اليومية في النظام المحاسبي", "ar")).toHaveLength(2);
  });
  it("never adds a fact", () => {
    for (const b of splitBullets(AR.experience[0].responsibilities)) {
      const r = rewriteBullet(b, "ar");
      expect(unsupportedFacts(b, r.suggestion)).toEqual([]);
    }
  });
});

describe("summary draft", () => {
  it("uses only resume facts (Arabic, neutral wording)", () => {
    const d = draftSummary(AR);
    expect(d.ok).toBe(true);
    if (!d.ok) return;
    expect(d.text).toContain("محاسب");
    expect(d.text).toContain("شركة الأفق");
    expect(d.text).toMatch(/بخبرة \d+ سنوات/);
    expect(d.text).not.toMatch(/يعمل|تعمل|حاصل|حاصلة/); // no gendered verbs
    expect(unsupportedFacts(resumeFacts(AR).sourceText, d.text)).toEqual([]);
    expect(d.factsUsed.map((x) => x.key)).toEqual(expect.arrayContaining(["title", "years", "company", "skills", "degree", "languages"]));
  });
  it("English, with job-relevant skills first", () => {
    const d = draftSummary(sampleResume.en, "We need SAP and IFRS experience. SAP S/4HANA required.");
    expect(d.ok).toBe(true);
    if (d.ok) {
      expect(d.text).toMatch(/^Senior Accountant/);
      expect(unsupportedFacts(resumeFacts(sampleResume.en).sourceText, d.text)).toEqual([]);
    }
  });
  it("asks for a title instead of guessing", () => {
    expect(draftSummary(resumeDocSchema.parse({ title: "x", locale: "ar" }))).toEqual({ ok: false, reason: "need_title" });
  });
  it("chooses a/an correctly", () => {
    expect(article("Accountant")).toBe("an");
    expect(article("Bachelor of Commerce")).toBe("a");
    expect(article("MBA in Finance")).toBe("an");
    expect(article("University degree")).toBe("a");
    expect(article("HR Specialist")).toBe("an");
  });
});

describe("skill suggestions", () => {
  it("finds skills in the user's own experience, separately from job-only skills", () => {
    const s = suggestSkills(AR, JOB_PROCUREMENT_REAL);
    const own = s.fromExperience.map((x) => x.groupId);
    expect(own).toContain("sap"); // written in the experience, not in the skills list
    expect(own).toContain("purchase-orders");
    expect(own).not.toContain("excel"); // already listed
    const job = s.jobOnly.map((x) => x.groupId);
    expect(job).not.toContain("purchase-orders"); // the user has it in their text
    expect(job.filter((g) => own.includes(g))).toEqual([]);
  });
});

describe("cover letter", () => {
  it("fills facts and leaves visible placeholders for unknowns", () => {
    const l = draftCoverLetter(AR, { jobText: JOB_PROCUREMENT_REAL });
    expect(l).toContain("[اسم الجهة]");
    expect(l).toContain("«مندوب مشتريات»");
    expect(l).toContain("عبدالله محمد");
    expect(l).toContain("متابعة طلبات الشراء ومطابقة الكميات مع الفواتير"); // the most relevant bullet
    expect(unsupportedFacts(resumeFacts(AR).sourceText, l)).toEqual([]);
  });
  it("English letter with a company name", () => {
    const l = draftCoverLetter(sampleResume.en, { company: "Acme", jobTitle: "Accountant" });
    expect(l).toMatch(/^Dear Acme Hiring Team,/);
    expect(l).toContain("Accountant position at Acme");
  });
});

describe("tailor plan", () => {
  it("proposes changes; risky ones start unticked", () => {
    const plan = tailorPlan(AR, JOB_PROCUREMENT_REAL);
    const byKind = (k: string) => plan.proposals.filter((p) => p.kind === k);
    expect(plan.jobTitle).toBe("مندوب مشتريات");
    expect(byKind("own_skill").every((p) => p.defaultOn)).toBe(true);
    expect(byKind("job_skill").every((p) => !p.defaultOn)).toBe(true);
    expect(byKind("title")[0]?.defaultOn).toBe(false);
  });
  it("applies only what was ticked and raises the score", () => {
    const plan = tailorPlan(AR, JOB_PROCUREMENT_REAL);
    const on = new Set(plan.proposals.filter((p) => p.defaultOn).map((p) => p.id));
    const next = applyPlan(AR, plan, on);
    expect(next.target_job_title).toBe(AR.target_job_title); // title not ticked
    expect(next.skills.map((s) => s.name)).toEqual(expect.arrayContaining(["SAP"]));
    const after = tailorPlan(next, JOB_PROCUREMENT_REAL).scoreBefore;
    expect(after).toBeGreaterThanOrEqual(plan.scoreBefore);
    expect(applyPlan(AR, plan, new Set())).toEqual(AR);
  });
});
