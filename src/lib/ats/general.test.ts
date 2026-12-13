import { describe, expect, it } from "vitest";
import { analyzeResumeGeneral, quantifiedLines, skillItems } from "./general";
import { normalizeText } from "./normalize";
import { RESUME_AR_GOOD } from "./engine.test.data";

const STRONG = `سالم العتيبي
salem@example.com | +966 55 000 0000 | الرياض
الملخص المهني
محاسب بخبرة 6 سنوات في إعداد القوائم المالية والإقفال الشهري لشركات التجزئة، وأعمل يومياً على SAP وExcel المتقدم، وأسهمت في أتمتة المطابقات البنكية.
الخبرات العملية
محاسب أول — شركة الأفق
03/2019 – حتى الآن
أعددت التقارير المالية الشهرية لـ 4 فروع
خفّضت مدة الإقفال الشهري من 10 أيام إلى 6 أيام
طابقت 12 حساباً بنكياً شهرياً دون ملاحظات في المراجعة
وفّرت 8% من تكلفة المستلزمات بمقارنة عروض الموردين
التعليم
بكالوريوس المحاسبة — جامعة الملك سعود | 2018
المهارات
SAP، Excel، القوائم المالية، المطابقات البنكية، الإقفال الشهري، ضريبة القيمة المضافة`;

describe("general resume check", () => {
  it("scores a complete, quantified resume high", () => {
    const r = analyzeResumeGeneral({ text: STRONG, source: "upload", fileType: "docx" });
    expect(r.keywords).toEqual([]);
    expect(r.criteria.map((c) => c.id)).toEqual(["structure", "contact", "summary", "achievements", "dates", "skills_list", "format"]);
    expect(r.criteria.reduce((n, c) => n + c.max, 0)).toBe(100);
    expect(r.score).toBeGreaterThanOrEqual(90);
    expect(r.strengths.map((n) => n.code)).toEqual(expect.arrayContaining(["structure_ok", "achievements_ok", "contact_complete"]));
    expect(r.recommendations.at(-1)?.code).toBe("compare_with_job");
  });

  it("flags what's missing in a weak resume", () => {
    const weak = "أحمد\nأبحث عن وظيفة مناسبة في أي مجال، لدي رغبة في التعلم والعمل الجماعي وأحب التحدي والتطوير المستمر.";
    const r = analyzeResumeGeneral({ text: weak, source: "upload" });
    expect(r.score).toBeLessThan(35);
    const codes = r.recommendations.map((n) => n.code);
    expect(codes).toEqual(expect.arrayContaining(["missing_sections", "add_email", "add_phone", "add_summary", "quantify"]));
  });

  it("works on the regular test resume", () => {
    const r = analyzeResumeGeneral({ text: RESUME_AR_GOOD, source: "upload" });
    expect(r.score).toBeGreaterThan(50);
    expect(r.criteria.find((c) => c.id === "dates")?.score).toBe(10);
  });

  it("counts result lines, not dates, years or phone numbers", () => {
    expect(quantifiedLines("01/2019 – حتى الآن\n+966 55 000 0000\nبكالوريوس المحاسبة | 2018\nخفّضت مدة الإقفال من 10 أيام إلى 6 أيام")).toHaveLength(1);
    expect(quantifiedLines("رفعت رضا العملاء إلى ٩٥٪ خلال الربع الأول")).toHaveLength(1);
    expect(quantifiedLines("محاسب بخبرة 6 سنوات في إعداد القوائم المالية")).toHaveLength(0);
  });

  it("finds an opening profile paragraph that has no heading, and asks for one", () => {
    const text = [
      "سالم العتيبي", "0500000000", "salem@example.com", "الرياض",
      "محاسب أطمح إلى بداية مهنية قوية تسهم في نجاح الشركة، لدي خبرة في خدمة العملاء",
      "والمحاسبة والتسويق وإعداد التقارير المالية، وأسعى إلى تطوير مهاراتي العملية باستمرار",
      "الخبرات", "محاسب - شركة الأفق", "التعليم", "بكالوريوس محاسبة", "المهارات", "Excel", "SAP",
    ].join("\n");
    const r = analyzeResumeGeneral({ text, source: "upload", fileType: "pdf" });
    const summary = r.criteria.find((c) => c.id === "summary")!;
    expect(summary.score).toBeGreaterThan(0);
    const codes = r.recommendations.map((n) => n.code);
    expect(codes).toContain("label_summary");
    expect(codes).not.toContain("add_summary");
  });

  it("reads skills grouped by category", () => {
    expect(skillItems(normalizeText("المهارات\nالمهارات التقنية: Excel، برمجة مواقع\nالمهارات الشخصية: العمل ضمن فريق\nالدورات والشهادات\nإدارة المشاريع"))).toEqual(["excel", "برمجه مواقع", "العمل ضمن فريق"]);
  });

  it("reads the skills list", () => {
    expect(skillItems(normalizeText("المهارات\nSAP، Excel، Power BI\n- SQL\nاللغات\nالعربية"))).toEqual(["sap", "excel", "power bi", "sql"]);
  });
});
