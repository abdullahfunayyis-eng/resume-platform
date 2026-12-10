import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extractResumeText, sniffType, MAX_UPLOAD_BYTES } from "./extract";
import { analyzeResume } from "./engine";
import { resumeDocToInput } from "./from-doc";
import { sampleResume } from "@/lib/resume/sample";
import { JOB_AR } from "./engine.test.data";

const file = (bytes: Uint8Array | string, name: string) => new File([typeof bytes === "string" ? bytes : Buffer.from(bytes)], name);
const PDF = "test-results/export/sample-ar.pdf";
const DOCX = "test-results/export/sample-ar.docx";
const haveFixtures = existsSync(PDF) && existsSync(DOCX); // produced by export.test.ts

describe("upload validation", () => {
  it("rejects missing, empty and oversized files", async () => {
    expect(await extractResumeText(null)).toEqual({ ok: false, error: "no_file" });
    expect(await extractResumeText(file("", "a.pdf"))).toEqual({ ok: false, error: "no_file" });
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    expect(await extractResumeText(file(big, "a.pdf"))).toEqual({ ok: false, error: "too_large" });
  });

  it("rejects executables and disguised files by their bytes", async () => {
    expect(await extractResumeText(file("MZ\x90\x00 fake exe", "cv.exe"))).toEqual({ ok: false, error: "bad_type" });
    expect(await extractResumeText(file("MZ\x90\x00 fake exe renamed", "cv.pdf"))).toEqual({ ok: false, error: "bad_type" });
    expect(await extractResumeText(file("%PDF-1.7 but named docx", "cv.docx"))).toEqual({ ok: false, error: "bad_type" });
    expect(sniffType(new TextEncoder().encode("%PDF-1.4"))).toBe("pdf");
  });

  it("reports corrupt PDFs as unreadable", async () => {
    expect(await extractResumeText(file("%PDF-1.7 garbage garbage", "cv.pdf"))).toEqual({ ok: false, error: "unreadable" });
  });
});

describe.skipIf(!haveFixtures)("extraction from real files", () => {
  it("reads an Arabic PDF and scores it like the same resume from the builder", async () => {
    const r = await extractResumeText(file(new Uint8Array(readFileSync(PDF)), "cv.pdf"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.fileType).toBe("pdf");
    const fromPdf = analyzeResume({ text: r.text, source: "upload", fileType: "pdf" }, { text: JOB_AR, title: "محاسب أول" });
    const fromBuilder = analyzeResume(resumeDocToInput(sampleResume.ar), { text: JOB_AR, title: "محاسب أول" });
    expect(Math.abs(fromPdf.score - fromBuilder.score)).toBeLessThanOrEqual(12);
    expect(fromPdf.keywords.find((k) => k.term === "SAP")?.found).toBe(true);
  });

  it("reads an Arabic DOCX", async () => {
    const r = await extractResumeText(file(new Uint8Array(readFileSync(DOCX)), "cv.docx"));
    expect(r.ok && r.fileType === "docx" && r.text.includes("محاسب أول")).toBe(true);
  });
});

describe("builder input", () => {
  it("computes years from experience dates when not stated", () => {
    const doc = { ...sampleResume.en, years_of_experience: "", experience: [{ ...sampleResume.en.experience[0], start_date: "2020-01-01", is_current: false, end_date: "2024-01-01" }] };
    expect(resumeDocToInput(doc).structured!.yearsOfExperience).toBe(4);
  });
});
