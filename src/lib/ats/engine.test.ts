import { describe, expect, it } from "vitest";
import { analyzeResume, inferYears, requiredYears } from "./engine";
import { extractJobKeywords } from "./keywords";
import { containsPhrase, indexText, normalizeText, phraseStems, repairExtractedArabic, stem } from "./normalize";

import { JOB_AR, JOB_EN, RESUME_AR_GOOD, RESUME_AR_UNRELATED, RESUME_EN } from "./engine.test.data";

describe("normalisation", () => {
  it("folds Arabic letter variants, diacritics and digits", () => {
    expect(normalizeText("الإدارةُ المالية ٢٠٢٤")).toBe("الاداره الماليه 2024");
  });
  it("repairs reversed lam-alef from PDF extraction", () => {
    expect(repairExtractedArabic("واإلقفال الشهري و األرباح")).toBe("والإقفال الشهري و الأرباح");
  });
  it("stems Arabic and English so word forms match", () => {
    expect(stem(normalizeText("المحاسبين"))).toBe(stem(normalizeText("محاسب")));
    expect(stem("developers")).toBe(stem("developer"));
  });
  it("matches phrases even when PDF extraction reverses word order", () => {
    const idx = indexText("المشاريع إدارة في خبرة");
    expect(containsPhrase(idx, phraseStems("إدارة المشاريع"))).toBe(true);
    expect(containsPhrase(idx, phraseStems("إدارة الجودة"))).toBe(false);
  });
});

describe("keyword extraction", () => {
  it("finds dictionary skills and Arabic/English synonyms", () => {
    const k = extractJobKeywords(JOB_AR);
    const ids = k.map((x) => x.term).join(" | ");
    expect(ids).toMatch(/Excel/);
    expect(ids).toMatch(/SAP/);
    expect(ids).toMatch(/ضريبة القيمة المضافة/);
    expect(ids).toMatch(/SOCPA/);
    expect(k.length).toBeLessThanOrEqual(25);
    // generic job words are never keywords
    expect(k.some((x) => /^(خبرة|المتطلبات|سنوات)$/.test(x.term))).toBe(false);
  });
  it("reads required years in both languages", () => {
    expect(requiredYears(normalizeText(JOB_AR))).toBe(4);
    expect(requiredYears(normalizeText(JOB_EN))).toBe(3);
    expect(inferYears(normalizeText("2016 – 2020 ثم 2021 – حتى الآن"), new Date("2026-06-01"))).toBe(9);
  });
});

describe("scoring", () => {
  it("rates a matching Arabic resume high and explains it", () => {
    const r = analyzeResume({ text: RESUME_AR_GOOD, source: "upload", fileType: "docx" }, { text: JOB_AR, title: "محاسب أول" });
    expect(r.score).toBeGreaterThanOrEqual(75);
    expect(r.criteria.map((c) => c.id)).toEqual(["keywords", "skills", "experience", "education", "summary", "contact", "format"]);
    expect(r.criteria.reduce((n, c) => n + c.max, 0)).toBe(100);
    expect(r.strengths.length).toBeGreaterThan(0);
  });

  it("rates an unrelated resume low with concrete recommendations", () => {
    const r = analyzeResume({ text: RESUME_AR_UNRELATED, source: "upload", fileType: "pdf" }, { text: JOB_AR, title: "محاسب أول" });
    expect(r.score).toBeLessThan(40);
    const codes = r.recommendations.map((x) => x.code);
    expect(codes).toContain("add_skills");
    // the same item is never suggested twice
    const suggested = r.recommendations.flatMap((x) => (x.params?.items as string[] | undefined) ?? []);
    expect(new Set(suggested).size).toBe(suggested.length);
    expect(codes).toContain("add_email");
    expect(codes).toContain("docx_for_arabic");
    const missing = r.keywords.filter((k) => !k.found).map((k) => k.term).join(" ");
    expect(missing).toMatch(/SAP/);
  });

  it("is deterministic", () => {
    const a = analyzeResume({ text: RESUME_EN, source: "upload", fileType: "pdf" }, { text: JOB_EN });
    const b = analyzeResume({ text: RESUME_EN, source: "upload", fileType: "pdf" }, { text: JOB_EN });
    expect(a).toEqual(b);
  });

  it("rates a matching English resume high", () => {
    const r = analyzeResume({ text: RESUME_EN, source: "upload", fileType: "pdf" }, { text: JOB_EN });
    expect(r.score).toBeGreaterThanOrEqual(75);
    expect(r.criteria.find((c) => c.id === "experience")!.facts.requiredYears).toBe(3);
  });

  it("still matches when the PDF reversed Arabic word order", () => {
    const reversedLines = RESUME_AR_GOOD.split("\n").map((l) => l.split(" ").reverse().join(" ")).join("\n");
    const normal = analyzeResume({ text: RESUME_AR_GOOD, source: "upload", fileType: "pdf" }, { text: JOB_AR, title: "محاسب أول" });
    const reversed = analyzeResume({ text: reversedLines, source: "upload", fileType: "pdf" }, { text: JOB_AR, title: "محاسب أول" });
    expect(Math.abs(normal.score - reversed.score)).toBeLessThanOrEqual(5);
  });
});
