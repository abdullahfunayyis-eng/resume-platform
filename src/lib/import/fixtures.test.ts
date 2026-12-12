import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { describe, it } from "vitest";
import { resumeDocSchema } from "@/lib/resume/schema";
import { resumeDocx } from "@/lib/export/docx";
import { resumeHtml } from "@/lib/export/html";
import { htmlToPdf } from "@/lib/export/pdf";

/**
 * Writes the sample PDF/Word files used by tests/e2e/import.smoke.mjs.
 * Only runs with WRITE_FIXTURES=1 (scripts/test-e2e.sh sets it). The data is
 * made up; no real person's resume is ever committed or used in CI.
 */
export const IMPORT_FIXTURE = resumeDocSchema.parse({
  title: "سيرة تجريبية",
  locale: "ar",
  target_job_title: "محاسب أول",
  professional_summary: "محاسب بخبرة في القوائم المالية والإقفال الشهري.",
  personal: { full_name: "سالم العتيبي", email: "salem@example.com", phone: "+966 55 000 0000", city: "الرياض", country: "السعودية" },
  experience: [
    { company: "شركة الأفق", job_title: "محاسب", start_date: "2021-03-01", is_current: true, responsibilities: "إعداد التقارير المالية الشهرية\nمتابعة طلبات الشراء", achievements: "خفض وقت الإقفال الشهري من 10 أيام إلى 6 أيام" },
    { company: "مؤسسة النخبة", job_title: "محاسب مساعد", start_date: "2018-01-01", end_date: "2020-12-01", responsibilities: "مطابقة كشوف الحسابات البنكية" },
  ],
  education: [{ institution: "معهد الإدارة العامة", major: "المحاسبة", degree: "دبلوم", graduation_year: "2017" }],
  skills: [
    { name: "Excel", category: "technical" },
    { name: "برمجة مواقع", category: "technical" },
    { name: "العمل ضمن فريق", category: "soft" },
  ],
  certifications: [{ name: "إدارة المشاريع", issuer: "معهد الإدارة العامة", issued_on: "2022-05-01" }],
  languages: [
    { language: "العربية", proficiency: "native" },
    { language: "الإنجليزية", proficiency: "advanced" },
  ],
});

const config = { accent: "#0f1f3d", headingStyle: "bar" as const, density: "normal" as const };
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";

describe.runIf(process.env.WRITE_FIXTURES === "1")("import fixtures", () => {
  it("writes test-results/import-fixture.docx and .pdf", async () => {
    mkdirSync("test-results", { recursive: true });
    writeFileSync("test-results/import-fixture.docx", await resumeDocx(IMPORT_FIXTURE, config));
    if (existsSync(chrome)) writeFileSync("test-results/import-fixture.pdf", await htmlToPdf(await resumeHtml(IMPORT_FIXTURE, config), IMPORT_FIXTURE.title));
  }, 120_000);
});
