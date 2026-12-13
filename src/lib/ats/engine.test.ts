import { describe, expect, it } from "vitest";
import { analyzeResume, guessJobTitle, inferYears, requiredYears } from "./engine";
import { cleanLabel, extractJobKeywords } from "./keywords";
import { normalizeText as nt } from "./normalize";
import { containsPhrase, indexText, normalizeText, phraseStems, repairExtractedArabic, stem } from "./normalize";

import { JOB_AR, JOB_EN, JOB_PROCUREMENT_AR, JOB_PROCUREMENT_REAL, RESUME_ACCOUNTANT_PDF, RESUME_AR_GOOD, RESUME_AR_UNRELATED, RESUME_EN } from "./engine.test.data";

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

describe("real-case regression (procurement ad vs accountant PDF)", () => {
  const k = extractJobKeywords(JOB_PROCUREMENT_AR);
  const terms = k.map((x) => x.term);
  it("cleans Arabic prefixes in labels", () => {
    expect(cleanLabel("للوائح")).toBe("اللوائح");
    expect(cleanLabel("والسلع")).toBe("السلع");
    expect(cleanLabel("ومطابقة")).toBe("مطابقة");
    expect(cleanLabel("وظيفية")).toBe("وظيفية");
    expect(cleanLabel("واجبات")).toBe("واجبات");
    expect(cleanLabel("للمواد")).toBe("المواد");
    expect(cleanLabel("يعادله.")).toBe("يعادله");
  });
  it("produces clean, non-redundant keywords", () => {
    expect(terms.some((t) => /^(و|لل)/.test(t) && !/^(وظيف|واجب)/.test(t))).toBe(false);
    expect(terms.some((t) => /\sو/.test(t))).toBe(false); // no «المواد والسلع»
    expect(terms).not.toContain("طريق");
    expect(terms).not.toContain("دراسة");
    expect(terms).not.toContain("المباشر");
    // purchasing ideas come from the dictionary, each once
    expect(k.filter((x) => x.groupId === "procurement")).toHaveLength(1);
    expect(k.some((x) => x.groupId === "purchase-orders")).toBe(true);
    expect(k.some((x) => x.groupId === "quotations")).toBe(true);
    // no word repeated in more than two keywords
    const stems = k.flatMap((x) => (x.groupId ? [] : x.variants[0]));
    for (const s of new Set(stems)) expect(stems.filter((y) => y === s).length).toBeLessThanOrEqual(2);
  });
  it("reads years, city and strengths from the uploaded resume", () => {
    const now = new Date("2026-12-10");
    expect(requiredYears(nt(JOB_PROCUREMENT_AR))).toBe(2);
    expect(inferYears(nt(RESUME_ACCOUNTANT_PDF), now)).toBe(7); // 2018–2020 + 2021–now
    const r = analyzeResume({ source: "upload", fileType: "pdf", text: RESUME_ACCOUNTANT_PDF }, { text: JOB_PROCUREMENT_AR });
    const contact = r.criteria.find((c) => c.id === "contact")!;
    expect(contact.facts.location).toBe(true);
    expect(r.strengths.map((s) => s.code)).toEqual(expect.arrayContaining(["degree_ok", "format_ok", "years_ok"]));
    // an accountant is a weak match for a procurement role
    expect(r.score).toBeLessThan(60);
  });
});

describe("real ad from the user (procurement, government)", () => {
  const k = extractJobKeywords(JOB_PROCUREMENT_REAL);
  const terms = k.map((x) => x.term);
  it("reads the title after «مسمى الوظيفة», not the heading", () => {
    expect(guessJobTitle(JOB_PROCUREMENT_REAL)).toBe("مندوب مشتريات");
    expect(guessJobTitle("Job description\nAccountant\n...")).toBe("Accountant");
    expect(guessJobTitle("Job title: Data Analyst\nWe are hiring")).toBe("Data Analyst");
  });
  it("does not confuse «السعودي» with Saudization or checking with auditing", () => {
    expect(k.some((x) => x.groupId === "nitaqat")).toBe(false);
    expect(k.some((x) => x.groupId === "audit")).toBe(false);
    expect(terms).not.toContain("السعودي");
  });
  it("keeps real procurement terms and phrases", () => {
    expect(k.some((x) => x.groupId === "procurement")).toBe(true);
    expect(k.some((x) => x.groupId === "purchase-orders")).toBe(true);
    expect(terms).toContain("اللوائح التنظيمية");
    expect(terms).toContain("مطابقة الكميات");
    expect(terms.some((t) => /^(طريق|دراسة|المباشر|و|لل)/.test(t))).toBe(false);
  });
  it("scores an accountant as a partial match", () => {
    const r = analyzeResume({ source: "upload", fileType: "pdf", text: RESUME_ACCOUNTANT_PDF }, { text: JOB_PROCUREMENT_REAL });
    expect(r.score).toBeGreaterThan(30);
    expect(r.score).toBeLessThan(60);
  });
});

describe("recommendation labels", () => {
  it("names missing skills cleanly, required ones first", () => {
    const r = analyzeResume({ source: "builder", text: RESUME_AR_UNRELATED }, { text: JOB_AR });
    const rec = r.recommendations.find((x) => x.code === "add_skills");
    const items = (rec?.params?.items ?? []) as string[];
    expect(items.length).toBeGreaterThan(0);
    for (const i of items) expect(i).not.toMatch(/^و(?!ظيف)/);
    expect(items).not.toContain("محاسب");
  });
});

describe("guessJobTitle with Arabic headings", () => {
  it("skips a leading Arabic section heading", () => {
    expect(guessJobTitle("الوصف الوظيفي\nمندوب مشتريات\nالمهام")).toBe("مندوب مشتريات");
    expect(guessJobTitle("المسؤوليات:\nمحاسب أول")).toBe("محاسب أول");
  });
});

