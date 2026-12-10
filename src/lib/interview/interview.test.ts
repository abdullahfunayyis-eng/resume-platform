import { describe, expect, it } from "vitest";
import { resumeDocSchema } from "@/lib/resume/schema";
import { sampleResume } from "@/lib/resume/sample";
import { JOB_EN, JOB_PROCUREMENT_REAL } from "@/lib/ats/engine.test.data";
import { resumeFacts, unsupportedFacts } from "@/lib/assistant/facts";
import { buildInterviewPlan } from "./questions";
import { reviewAnswer } from "./feedback";

const AR = resumeDocSchema.parse({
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

describe("interview plan", () => {
  const plan = buildInterviewPlan(AR, JOB_PROCUREMENT_REAL);
  const byCat = (c: string) => plan.questions.filter((q) => q.category === c);

  it("takes the title from the job ad and covers every category", () => {
    expect(plan.jobTitle).toBe("مندوب مشتريات");
    for (const c of ["intro", "motivation", "experience", "practical"]) expect(byCat(c).length).toBeGreaterThan(0);
    expect(plan.questions[0].category).toBe("intro");
    expect(plan.askThem.length).toBeGreaterThanOrEqual(3);
  });

  it("backs requirement questions with the user's own resume lines", () => {
    const req = byCat("requirement");
    expect(req.length).toBeGreaterThan(0);
    const po = req.find((q) => q.evidence.some((e) => e.text.includes("طلبات الشراء")));
    expect(po).toBeTruthy();
    expect(po!.star).toBe(true);
    expect(po!.evidence[0].context).toBe("محاسب — شركة الأفق");
  });

  it("turns missing requirements into honest-gap questions", () => {
    expect(byCat("gap").length).toBeGreaterThan(0);
    expect(plan.gaps.length).toBe(byCat("gap").length);
    for (const g of byCat("gap")) expect(g.evidence).toEqual([]);
    expect(byCat("gap")[0].tips.join(" ")).toContain("لا تدّعِ");
  });

  it("asks about the user's achievement and never adds facts", () => {
    expect(plan.questions.some((q) => q.text.includes("خفض وقت الإقفال الشهري"))).toBe(true);
    const all = plan.questions.map((q) => [q.text, ...q.tips, ...q.evidence.map((e) => e.text)].join("\n")).join("\n");
    // only numbers that appear in the resume, or the fixed guidance figures (STAR timing, notice period)
    const extra = unsupportedFacts(resumeFacts(AR).sourceText + " STAR 30 60", all); // years are computed from the dates
    expect(extra).toEqual([]);
  });

  it("works in English and without a job ad", () => {
    const en = buildInterviewPlan(sampleResume.en, JOB_EN);
    expect(en.locale).toBe("en");
    expect(en.questions[0].text).toBe("Tell us about yourself.");
    const bare = buildInterviewPlan(sampleResume.en, "");
    expect(bare.questions.filter((q) => q.category === "requirement" || q.category === "gap")).toEqual([]);
    expect(bare.jobTitle).toBe(sampleResume.en.target_job_title);
  });

  it("asks why you're leaving only when you have a current job", () => {
    expect(plan.questions.some((q) => q.id === "leave")).toBe(true);
    const past = resumeDocSchema.parse({ ...AR, experience: [{ ...AR.experience[0], is_current: false, end_date: "2023-01-01" }] });
    expect(buildInterviewPlan(past, JOB_PROCUREMENT_REAL).questions.some((q) => q.id === "leave")).toBe(false);
  });
});

describe("answer feedback", () => {
  const good =
    "عندما كنت محاسباً في شركة الأفق كان الإقفال الشهري يتأخر عشرة أيام بسبب مطابقة الفواتير يدوياً. كانت مهمتي تسريع الإقفال دون أخطاء. قمت بتصميم ملف Excel يطابق طلبات الشراء مع الفواتير آلياً، واتفقت مع المشتريات على موعد ثابت لتسليم المستندات، ودرّبت زميلين على استخدامه. والنتيجة أن الإقفال انخفض من 10 أيام إلى 6 أيام خلال ثلاثة أشهر، وانخفضت أخطاء المطابقة بشكل ملحوظ.";
  it("recognises a complete STAR answer", () => {
    const f = reviewAnswer(good, { star: true, keyword: "طلبات الشراء" });
    expect(f.passed).toEqual(expect.arrayContaining(["length_ok", "situation", "action", "result", "metric", "on_topic"]));
    expect(f.missing).toEqual([]);
    expect(f.seconds).toBeGreaterThan(20);
  });
  it("points out what's missing", () => {
    const f = reviewAnswer("يعني نحن قمنا بعمل جيد في المشتريات وكان الفريق ممتاز", { star: true, keyword: "Excel" });
    expect(f.missing).toEqual(expect.arrayContaining(["length_short", "result", "metric", "my_role", "on_topic", "filler"]));
    expect(f.fillers).toContain("يعني");
  });
  it("English", () => {
    const f = reviewAnswer(
      "When I joined the finance team at Horizon, month-end close took ten days. My task was to shorten it. I built an Excel reconciliation template, agreed a fixed document deadline with procurement and trained two colleagues. As a result the close was reduced from 10 to 6 days within a quarter, and reconciliation errors dropped noticeably.",
      { star: true, keyword: "Excel" },
    );
    expect(f.missing).toEqual([]);
  });
  it("non-STAR answers only get length and filler checks", () => {
    const f = reviewAnswer("أستطيع المباشرة بعد انتهاء فترة الإشعار وهي ثلاثون يوماً من تاريخ قبول العرض.", { star: false });
    expect(f.passed.concat(f.missing).every((c) => ["length_short", "length_ok", "length_long", "filler"].includes(c))).toBe(true);
  });
});
