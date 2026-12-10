import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { resumeDocSchema, type ResumeDoc } from "@/lib/resume/schema";
import { sampleResume } from "@/lib/resume/sample";
import { resumeDocx } from "@/lib/export/docx";
import { resumeHtml } from "@/lib/export/html";
import { htmlToPdf } from "@/lib/export/pdf";
import { visualToLogical } from "./bidi";
import { parseDate, parseResumeText } from "./parse";

const config = { accent: "#0f1f3d", headingStyle: "bar" as const, density: "normal" as const };
const hasChrome = existsSync(process.env.CHROME_PATH || "/usr/bin/google-chrome");

/** A fuller resume: two jobs (one ended), achievements, two degrees, projects. */
const RICH_AR: ResumeDoc = resumeDocSchema.parse({
  title: "سيرة",
  locale: "ar",
  target_job_title: "محاسب أول",
  professional_summary: "محاسب بخبرة في القوائم المالية والإقفال الشهري.",
  personal: { full_name: "عبدالله محمد", email: "abdullah@example.com", phone: "+966 55 123 4567", city: "الرياض", country: "السعودية", linkedin_url: "linkedin.com/in/abdullah" },
  experience: [
    {
      company: "شركة الأفق",
      job_title: "محاسب",
      start_date: "2021-03-01",
      is_current: true,
      responsibilities: "إعداد التقارير المالية الشهرية\nتسجيل القيود اليومية على نظام SAP",
      achievements: "خفض وقت الإقفال الشهري من 10 أيام إلى 6 أيام",
    },
    { company: "مؤسسة النخبة", job_title: "محاسب مساعد", start_date: "2018-01-01", end_date: "2020-12-01", responsibilities: "مطابقة كشوف الحسابات البنكية" },
  ],
  education: [
    { institution: "جامعة الملك سعود", major: "المحاسبة", degree: "بكالوريوس", graduation_year: "2017" },
    { institution: "معهد الإدارة العامة", major: "المحاسبة الحكومية", degree: "دبلوم", graduation_year: "2019" },
  ],
  skills: [
    { name: "Excel", category: "technical" },
    { name: "SAP", category: "technical" },
    { name: "ضريبة القيمة المضافة", category: "professional" },
    { name: "العمل ضمن فريق", category: "soft" },
  ],
  certifications: [{ name: "شهادة SOCPA", issuer: "الهيئة السعودية للمراجعين والمحاسبين", issued_on: "2022-05-01" }],
  languages: [
    { language: "العربية", proficiency: "native" },
    { language: "الإنجليزية", proficiency: "advanced" },
  ],
});

async function pdfText(doc: ResumeDoc) {
  const bytes = await htmlToPdf(await resumeHtml(doc, config), doc.title);
  const pdf = await getDocumentProxy(new Uint8Array(bytes), { disableFontFace: true });
  return ((await extractText(pdf, { mergePages: false })).text as string[]).join("\n");
}
async function docxText(doc: ResumeDoc) {
  return (await mammoth.extractRawText({ buffer: await resumeDocx(doc, config) })).value;
}

function expectSameCore(got: ResumeDoc, want: ResumeDoc) {
  expect(got.locale).toBe(want.locale);
  expect(got.personal.full_name).toBe(want.personal.full_name);
  expect(got.personal.email).toBe(want.personal.email);
  expect(got.target_job_title).toBe(want.target_job_title);
  expect(got.professional_summary).toBe(want.professional_summary);
  expect(got.experience.map((e) => [e.job_title, e.company, e.start_date.slice(0, 7), e.is_current])).toEqual(
    want.experience.map((e) => [e.job_title, e.company, e.start_date.slice(0, 7), e.is_current]),
  );
  expect(got.experience[0].responsibilities.split("\n")).toEqual(want.experience[0].responsibilities.split("\n"));
  expect(got.education.map((e) => [e.degree, e.major, e.institution, e.graduation_year])).toEqual(want.education.map((e) => [e.degree, e.major, e.institution, e.graduation_year]));
  expect(got.skills.map((s) => s.name).sort()).toEqual(want.skills.map((s) => s.name).sort());
  expect(got.languages.map((l) => [l.language, l.proficiency])).toEqual(want.languages.map((l) => [l.language, l.proficiency]));
  expect(got.certifications.map((c) => c.name)).toEqual(want.certifications.map((c) => c.name));
}

describe("bidi repair of PDF lines", () => {
  it("restores Arabic reading order and keeps Latin runs intact", () => {
    expect(visualToLogical("سنان ال عبدالله")).toBe("عبدالله ال سنان");
    expect(visualToLogical("Excel، SAP :التقنية المهارات")).toBe("المهارات التقنية: Excel، SAP");
    expect(visualToLogical("(مبتدئ) هندي ،(متوسط) عربي")).toBe("عربي (متوسط)، هندي (مبتدئ)");
    expect(visualToLogical("linkedin.co.uk | السعودية ، نجران | +966538009899")).toBe("+966538009899 | نجران ، السعودية | linkedin.co.uk");
    expect(visualToLogical(".ERP")).toBe("ERP.");
    expect(visualToLogical("Prepared VAT returns")).toBe("Prepared VAT returns");
  });
});

describe("dates", () => {
  it("reads common formats", () => {
    expect(parseDate("يناير 2019م")).toBe("2019-01-01");
    expect(parseDate("03/2019")).toBe("2019-03-01");
    expect(parseDate("2019-11")).toBe("2019-11-01");
    expect(parseDate("Sep 2020")).toBe("2020-09-01");
    expect(parseDate("٢٠٢١")).toBe("2021-01-01");
  });
});

describe("round trip: export → import", () => {
  it("Arabic Word file", async () => expectSameCore(parseResumeText(await docxText(RICH_AR), "docx").doc, RICH_AR));
  it("English Word file", async () => expectSameCore(parseResumeText(await docxText(sampleResume.en), "docx").doc, sampleResume.en));
  it.skipIf(!hasChrome)("Arabic PDF (visual order repaired)", async () => {
    const r = parseResumeText(await pdfText(RICH_AR), "pdf");
    expectSameCore(r.doc, RICH_AR);
    expect(r.doc.experience[0].achievements).toContain("خفض وقت الإقفال الشهري");
  });
  it.skipIf(!hasChrome)("English PDF", async () => expectSameCore(parseResumeText(await pdfText(sampleResume.en), "pdf").doc, sampleResume.en));
});

describe("free-form resumes", () => {
  it("handles a typical hand-made Arabic CV and keeps unknown lines", () => {
    const text = `أحمد علي
مهندس برمجيات
ahmed@mail.com - 0551234567 - جدة
نبذة عني
مطور ويب بخبرة في React وNode.js.
الخبرة العملية
مطور واجهات - شركة التقنية المتقدمة
يناير 2020م - حتى الآن
• تطوير واجهات بنظام React
• تحسين أداء الصفحات
متدرب
شركة الحلول الرقمية
2019 - 2019
التعليم
بكالوريوس علوم حاسب - جامعة الملك عبدالعزيز 2019
المهارات
React، Node.js، Git
الهوايات
القراءة`;
    const r = parseResumeText(text, "docx");
    expect(r.doc.personal).toMatchObject({ full_name: "أحمد علي", email: "ahmed@mail.com", phone: "0551234567", city: "جدة" });
    expect(r.doc.target_job_title).toBe("مهندس برمجيات");
    expect(r.doc.experience[0]).toMatchObject({ job_title: "مطور واجهات", company: "شركة التقنية المتقدمة", start_date: "2020-01-01", is_current: true });
    expect(r.doc.experience[0].responsibilities).toBe("تطوير واجهات بنظام React\nتحسين أداء الصفحات");
    expect(r.doc.experience[1]).toMatchObject({ job_title: "متدرب", company: "شركة الحلول الرقمية", start_date: "2019-01-01" });
    expect(r.doc.education[0]).toMatchObject({ degree: "بكالوريوس علوم حاسب", institution: "جامعة الملك عبدالعزيز", graduation_year: "2019" });
    expect(r.doc.skills.map((s) => s.name)).toEqual(["React", "Node.js", "Git"]);
    expect(r.unplaced).toEqual(["الهوايات", "القراءة"]); // shown to the user, never dropped
  });
  it("never fails on junk input", () => {
    const r = parseResumeText("x".repeat(70000) + "\n\n\n|||", "pdf");
    expect(r.doc.locale).toBe("en");
  });
});
