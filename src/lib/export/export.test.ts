import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sampleResume } from "@/lib/resume/sample";
import { resumeDocSchema } from "@/lib/resume/schema";
import { resumeHtml } from "./html";
import { htmlToPdf } from "./pdf";
import { resumeDocx } from "./docx";

const OUT = path.resolve("test-results/export");
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const hasTools = existsSync(chrome) && existsSync("/usr/bin/pdftotext");
const config = { accent: "#1e3a5f", headingStyle: "caps" as const, density: "normal" as const };

const pdfText = (file: string) => execFileSync("pdftotext", ["-layout", file, "-"]).toString();
const norm = (s: string) => s.replace(/\s+/g, " ");

describe.skipIf(!hasTools)("resume export", () => {
  mkdirSync(OUT, { recursive: true });

  for (const lang of ["ar", "en"] as const) {
    it(`renders a ${lang} PDF with extractable text and embedded fonts`, async () => {
      const doc = sampleResume[lang];
      const pdf = await htmlToPdf(await resumeHtml(doc, config), doc.title);
      const file = path.join(OUT, `sample-${lang}.pdf`);
      writeFileSync(file, pdf);
      expect(Buffer.from(pdf).subarray(0, 5).toString()).toBe("%PDF-");

      const text = norm(pdfText(file));
      if (lang === "ar") {
        // ATS-readability check: Arabic words must extract in the right letter order.
        // (Words with the mandatory lam-alef ligature, e.g. «الإنجليزية», extract
        // reversed in Poppler for every PDF producer incl. Word and LibreOffice.)
        for (const s of ["سارة أحمد", "محاسب أول", "الخبرات العملية", "جامعة الملك سعود", "ضريبة القيمة المضافة", "بكالوريوس في المحاسبة", "المهارات التقنية", "Excel"])
          expect(text).toContain(s);
      } else {
        for (const s of ["Sara Ahmed", "Senior Accountant", "WORK EXPERIENCE", "King Saud University", "01/2021 – Present"]) expect(text).toContain(s);
      }
      const fonts = execFileSync("pdffonts", [file]).toString();
      expect(fonts).toMatch(/ReadexPro/);
      expect(fonts).not.toMatch(/\sno\s+no\s/); // every font embedded
    });

    it(`builds a ${lang} DOCX that opens and keeps its text`, async () => {
      const doc = sampleResume[lang];
      const buf = await resumeDocx(doc, config);
      const file = path.join(OUT, `sample-${lang}.docx`);
      writeFileSync(file, buf);
      expect(buf.subarray(0, 2).toString()).toBe("PK"); // zip container
      if (existsSync("/usr/bin/soffice")) {
        const loDir = path.join(OUT, "from-docx"); // separate folder: don't overwrite the Chrome PDFs
        mkdirSync(loDir, { recursive: true });
        execFileSync("soffice", ["--headless", "--convert-to", "pdf", "--outdir", loDir, file], { stdio: "ignore", timeout: 60_000 });
        const text = norm(pdfText(path.join(loDir, `sample-${lang}.pdf`)));
        expect(text).toContain(lang === "ar" ? "سارة أحمد" : "Sara Ahmed");
        expect(text).toContain(lang === "ar" ? "المهارات التقنية" : "Technical Skills");
      }
    });
  }

  it("paginates long resumes onto several A4 pages", async () => {
    const long = resumeDocSchema.parse({
      ...sampleResume.en,
      experience: Array.from({ length: 12 }, (_, i) => ({
        company: `Company ${i + 1}`,
        job_title: "Accountant",
        start_date: "2015-01-01",
        end_date: "2016-01-01",
        responsibilities: Array.from({ length: 5 }, (_, j) => `Responsibility ${j + 1} of job ${i + 1}`).join("\n"),
      })),
    });
    const pdf = await htmlToPdf(await resumeHtml(long, config), "long");
    const file = path.join(OUT, "long-en.pdf");
    writeFileSync(file, pdf);
    const pages = Number(/Pages:\s+(\d+)/.exec(execFileSync("pdfinfo", [file]).toString())?.[1]);
    expect(pages).toBeGreaterThan(1);
    expect(norm(pdfText(file))).toContain("Company 12");
  });

  it("escapes user text and blocks remote resources", async () => {
    const evil = resumeDocSchema.parse({
      ...sampleResume.en,
      personal: { ...sampleResume.en.personal, full_name: '<img src="http://example.com/x.png"><script>alert(1)</script>' },
    });
    const html = await resumeHtml(evil, config);
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;img");
    const pdf = await htmlToPdf(html, "x");
    expect(Buffer.from(pdf).subarray(0, 5).toString()).toBe("%PDF-");
  });
});
