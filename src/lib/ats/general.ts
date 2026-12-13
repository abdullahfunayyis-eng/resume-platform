import { detectLocation, findSections, inferYears } from "./engine";
import { normalizeText, repairExtractedArabic } from "./normalize";
import { ENGINE_VERSION, type AnalysisResult, type Criterion, type Note, type ResumeInput } from "./types";

/**
 * General resume check — used when the visitor gives no job ad.
 * Judges the resume on its own (0–100), every point traceable to a rule:
 *   structure 20 · contact 10 · summary 15 · achievements 25 · dates 10 · skills 10 · format 10
 */
export const GENERAL_WEIGHTS = { structure: 20, contact: 10, summary: 15, achievements: 25, dates: 10, skills_list: 10, format: 10 } as const;

const clamp = (n: number, max: number) => Math.max(0, Math.min(max, n));
const SECTIONS = ["summary", "experience", "education", "skills"] as const;
// note: \b doesn't work after Arabic letters in JS regexes, so headings end with (space|colon|end)
const END = "(?=\\s|:|$)";
const SKILLS_HEADING = new RegExp(`^(المهارات|المهارت|مهارات|المهارات التقنيه|skills|technical skills|core skills|competencies)${END}`);
const SKILL_LABEL = /^(المهارات|مهارات|skills)|(تقنيه|التقنيه|الشخصيه|شخصيه|المهنيه|مهنيه|technical|soft|tools|الادوات|البرامج)$/;
const ANY_HEADING = new RegExp(
  `^(الملخص|الملخص المهني|نبذه|الخبرات|الخبره|الخبرات العمليه|التعليم|المؤهلات|المهارات|المهارت|الشهادات|الدورات|الدورات والشهادات|اللغات|المشاريع|summary|profile|experience|work experience|education|skills|certifications|courses|languages|projects)${END}`,
);

/** Lines that state a measurable result: a number that isn't a date, year, phone or email. */
export function quantifiedLines(raw: string): string[] {
  return raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .split(/\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 20 && l.length <= 400)
    .filter((l) => {
      const stripped = l
        .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, " ")
        .replace(/\+?\d[\d\s-]{7,}\d/g, " ") // phones
        .replace(/\b(0?[1-9]|1[0-2])\s*[/.-]\s*(19|20)\d{2}\b/g, " ") // 01/2019
        .replace(/\b(19|20)\d{2}\b/g, " ") // years
        .replace(/\d+\s*(سنه|سنة|سنوات|سنين|عام|أعوام|اعوام|years?|yrs)/gi, " "); // length of experience isn't a result
      return /\d/.test(stripped) || /[%٪]/.test(stripped);
    });
}

/** Items in the skills section (split on commas, bullets, pipes, lines). */
export function skillItems(norm: string): string[] {
  const lines = norm.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const i = lines.findIndex((l) => l.length <= 40 && SKILLS_HEADING.test(l));
  if (i < 0) return [];
  const items: string[] = [];
  for (let l of lines.slice(i + 1)) {
    // «المهارات التقنية: Excel، SAP» is a category line inside the skills section, not a new section
    const label = /^([^:：]{2,40})[:：]\s*(.+)$/.exec(l);
    if (label && SKILL_LABEL.test(label[1].trim())) l = label[2];
    else if (l.length <= 40 && ANY_HEADING.test(l) && !SKILL_LABEL.test(l)) break;
    for (const x of l.split(/[,،|•·;؛•]|\s-\s/)) {
      const v = x.replace(/^[-*–•\s]+/, "").trim();
      if (v.length >= 2 && v.length <= 60) items.push(v);
    }
    if (items.length > 60) break;
  }
  return items;
}

export function analyzeResumeGeneral(resume: ResumeInput): AnalysisResult {
  const rawText = resume.source === "upload" ? repairExtractedArabic(resume.text) : resume.text;
  const norm = normalizeText(rawText);
  const criteria: Criterion[] = [];
  const strengths: Note[] = [];
  const weaknesses: Note[] = [];
  const recs: Note[] = [];
  const sections = findSections(norm);

  // 1. Structure: the four standard sections (5 each)
  const present = SECTIONS.filter((k) => sections.found[k]);
  const missing = SECTIONS.filter((k) => !sections.found[k]);
  criteria.push({ id: "structure", score: present.length * 5, max: GENERAL_WEIGHTS.structure, facts: { present: present.length, total: SECTIONS.length } });
  if (missing.length === 0) strengths.push({ code: "structure_ok" });
  else recs.push({ code: "missing_sections", params: { missing: [...missing] } });

  // 2. Contact
  const email = /[\w.+-]+@[\w-]+\.[\w.]+/.exec(rawText)?.[0] ?? "";
  const phone = /(\+?\d[\d\s-]{7,}\d)/.exec(rawText)?.[0] ?? "";
  const location = detectLocation(norm);
  const linkedin = /linkedin\.com/i.test(rawText);
  const contact = (email ? 4 : 0) + (phone ? 4 : 0) + (location || linkedin ? 2 : 0);
  criteria.push({ id: "contact", score: contact, max: GENERAL_WEIGHTS.contact, facts: { email: !!email, phone: !!phone, location: !!location, linkedin } });
  if (!email) recs.push({ code: "add_email" });
  if (!phone) recs.push({ code: "add_phone" });
  if (!location && !linkedin) recs.push({ code: "add_city" });
  if (contact === GENERAL_WEIGHTS.contact) strengths.push({ code: "contact_complete" });

  // 3. Summary: present, a useful length, states experience or a target role
  const summary = sections.summary;
  let sum = 0;
  if (summary) sum += 5;
  if (summary.length >= 150 && summary.length <= 900) sum += 5;
  else if (summary.length >= 80) sum += 2;
  const statesYears = /\d+\s*(سنه|سنوات|سنين|عام|اعوام|years?|yrs)/.test(summary) || /(سنتين|خبره طويله)/.test(summary);
  if (statesYears) sum += 5;
  criteria.push({ id: "summary", score: clamp(sum, GENERAL_WEIGHTS.summary), max: GENERAL_WEIGHTS.summary, facts: { length: summary.length, statesYears } });
  if (!summary) recs.push({ code: "add_summary" });
  else {
    if (sections.summaryUnlabeled) recs.push({ code: "label_summary" });
    if (summary.length < 150) recs.push({ code: "extend_summary" });
    if (!statesYears) recs.push({ code: "summary_years" });
    if (sum >= 13) strengths.push({ code: "summary_good" });
  }

  // 4. Measurable achievements
  const quantified = quantifiedLines(rawText).length;
  const ach = quantified >= 4 ? 25 : quantified === 3 ? 21 : quantified === 2 ? 15 : quantified === 1 ? 8 : 0;
  criteria.push({ id: "achievements", score: ach, max: GENERAL_WEIGHTS.achievements, facts: { quantified } });
  if (quantified >= 3) strengths.push({ code: "achievements_ok", params: { n: quantified } });
  else recs.push({ code: "quantify", params: { n: quantified } });

  // 5. Dates: experience periods readable
  const years = inferYears(norm);
  const dates = years !== null ? 10 : sections.found.experience ? 3 : 0;
  criteria.push({ id: "dates", score: dates, max: GENERAL_WEIGHTS.dates, facts: { years } });
  if (years === null && sections.found.experience) recs.push({ code: "add_dates" });

  // 6. Skills listed
  const skills = skillItems(norm).length;
  const sk = skills >= 6 ? 10 : skills >= 3 ? 6 : skills >= 1 ? 3 : 0;
  criteria.push({ id: "skills_list", score: sk, max: GENERAL_WEIGHTS.skills_list, facts: { count: skills } });
  if (skills >= 6) strengths.push({ code: "skills_listed", params: { n: skills } });
  else if (sections.found.skills) recs.push({ code: "list_more_skills" });

  // 7. Format & parseability
  let fmt = 0;
  const fmtFacts: Criterion["facts"] = { textLength: rawText.length };
  if (resume.source === "builder") {
    fmt = 10;
    fmtFacts.builder = true;
  } else {
    const letters = (rawText.match(/[\p{L}]/gu) ?? []).length;
    const presentationForms = (rawText.match(/[ﭐ-﷿ﹰ-﻿]/g) ?? []).length;
    const garbled = letters > 0 && presentationForms / letters >= 0.02;
    if (rawText.length >= 300) fmt += 4;
    else if (rawText.length >= 100) fmt += 1;
    if (!garbled && letters > 0) fmt += 4;
    if (rawText.length >= 300 && rawText.length <= 12000) fmt += 2;
    Object.assign(fmtFacts, { garbled, tooLong: rawText.length > 12000 });
    if (rawText.length < 100) weaknesses.push({ code: "text_not_extractable" });
    if (garbled) weaknesses.push({ code: "garbled_text" });
    if (rawText.length > 12000) recs.push({ code: "too_long" });
    if (resume.fileType === "pdf" && /[؀-ۿ]/.test(rawText)) recs.push({ code: "docx_for_arabic" });
  }
  criteria.push({ id: "format", score: clamp(fmt, GENERAL_WEIGHTS.format), max: GENERAL_WEIGHTS.format, facts: fmtFacts });
  if (resume.source === "upload" && fmt >= 9) strengths.push({ code: "readable" });

  recs.push({ code: "compare_with_job" });
  const score = Math.round(clamp(criteria.reduce((n, c) => n + c.score, 0), 100));
  return { score, criteria, keywords: [], strengths, weaknesses, recommendations: recs, engineVersion: `${ENGINE_VERSION}+general` };
}
