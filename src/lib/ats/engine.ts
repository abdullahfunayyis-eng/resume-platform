import { extractJobKeywords, findSkillGroups, keywordFound } from "./keywords";
import { containsPhrase, indexText, normalizeText, repairExtractedArabic, stem, tokenize } from "./normalize";
import { isGeneric } from "./stopwords";
import { ENGINE_VERSION, type AnalysisResult, type Criterion, type JobInput, type Note, type ResumeInput } from "./types";

/**
 * Rule-based ATS match estimate (0–100). Every point is traceable to a rule:
 *   keywords 35 · skills 20 · experience 15 · education 10 · summary 5 · contact 5 · format 10
 * This is the platform's own estimate — not the result of any employer's ATS.
 */
export const WEIGHTS = { keywords: 35, skills: 20, experience: 15, education: 10, summary: 5, contact: 5, format: 10 } as const;

const SECTION_PATTERNS: Record<"experience" | "education" | "skills" | "summary", RegExp> = {
  experience: /(الخبرات|الخبره العمليه|الخبرات العمليه|الخبره المهنيه|السجل الوظيفي|work experience|professional experience|employment history|experience)/,
  education: /(التعليم|المؤهلات العلميه|المؤهلات الدراسيه|المؤهل العلمي|education|academic)/,
  skills: /(المهارات|المهارت|مهارات|skills|competencies)/,
  summary: /(الملخص المهني|الملخص|نبذه|الهدف الوظيفي|summary|profile|objective|about me)/,
};

const DEGREES: { level: number; patterns: RegExp }[] = [
  { level: 4, patterns: /(دكتوراه|دكتوراة|phd|ph\.d|doctorate)/ },
  { level: 3, patterns: /(ماجستير|master|mba|msc|m\.sc|ma\b)/ },
  { level: 2, patterns: /(بكالوريوس|بكالريوس|ليسانس|bachelor|bsc|b\.sc|ba\b|bs\b|university degree|شهاده جامعيه|درجه جامعيه)/ },
  { level: 1, patterns: /(دبلوم|diploma|associate)/ },
  { level: 0.5, patterns: /(ثانويه|ثانوي|high school|secondary)/ },
];

const clamp = (n: number, max: number) => Math.max(0, Math.min(max, n));
const round1 = (n: number) => Math.round(n * 10) / 10;

function degreeLevel(normText: string): number {
  for (const d of DEGREES) if (d.patterns.test(normText)) return d.level;
  return 0;
}

const NUM_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ثلاث: 3, ثلاثه: 3, اربع: 4, اربعه: 4, خمس: 5, خمسه: 5, ست: 6, سته: 6, سبع: 7, سبعه: 7, ثماني: 8, ثمان: 8, ثمانيه: 8, تسع: 9, تسعه: 9, عشر: 10, عشره: 10,
};

/** "3+ years", "5 years of experience", "خبرة لا تقل عن 3 سنوات", "٥ سنوات", "سنتين", "three years" */
export function requiredYears(jobNorm: string): number | null {
  const m =
    /(\d{1,2})\s*\+?\s*(?:-\s*\d{1,2}\s*)?(?:years?|yrs)/.exec(jobNorm) ??
    /(\d{1,2})\s*\+?\s*(?:-\s*\d{1,2}\s*)?(?:سنوات|سنه|سنين|اعوام|عام)/.exec(jobNorm);
  if (m) {
    const n = Number(m[1]);
    return n > 0 && n <= 40 ? n : null;
  }
  if (/(سنتين|سنتان|عامين|عامان)/.test(jobNorm)) return 2;
  const w = /\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:\+\s*)?years?/.exec(jobNorm) ?? /(?:^|\s)(ثلاث|ثلاثه|اربع|اربعه|خمس|خمسه|ست|سته|سبع|سبعه|ثماني|ثمان|ثمانيه|تسع|تسعه|عشر|عشره)\s+(?:سنوات|اعوام|سنين)/.exec(jobNorm);
  return w ? NUM_WORDS[w[1]] ?? null : null;
}

/**
 * Years from explicit statements, or from date ranges in any common shape:
 * «2016 – 2020», «03/2019 – Present», «يناير 2019م – ديسمبر 2022م», «من 2018 إلى 2021»,
 * and ranges reversed by PDF extraction («2022 – 2019»). Overlapping jobs are merged.
 */
export function inferYears(resumeNorm: string, now = new Date()): number | null {
  const stated = /(\d{1,2})\s*\+?\s*(?:years?|yrs)\s+(?:of\s+)?experience/.exec(resumeNorm) ?? /(\d{1,2})\s*(?:سنوات|سنه|عاما|اعوام)\s*(?:من\s*)?(?:الخبره|خبره)/.exec(resumeNorm);
  if (stated) return Number(stated[1]);
  const year = now.getFullYear();
  const Y = "(?:\\d{1,2}/)?((?:19|20)\\d{2})(?:/\\d{1,2})?";
  const P = "(present|current|now|to date|حتي الان|حتي تاريخه|الان|حاليا|للان|الحالي|مستمر)";
  const SEP = "(?:[-–—]|\\bto\\b|\\buntil\\b|الي|حتي)";
  const GAP = "[^\\d\\n]{0,16}?"; // month names, «م», spaces
  const re = new RegExp(`(?:${Y}|${P})${GAP}${SEP}${GAP}(?:${Y}|${P})`, "g");
  const spans: [number, number][] = [];
  for (const m of resumeNorm.matchAll(re)) {
    const a = m[1] ? Number(m[1]) : m[2] ? year : null;
    const b = m[3] ? Number(m[3]) : m[4] ? year : null;
    if (a === null || b === null || (!m[1] && !m[3])) continue;
    const [lo, hi] = a <= b ? [a, b] : [b, a];
    if (lo >= 1970 && hi <= year + 1 && hi - lo <= 45) spans.push([lo, hi]);
  }
  if (!spans.length) return null;
  spans.sort((x, y) => x[0] - y[0]);
  let total = 0;
  let [cs, ce] = spans[0];
  for (const [s, e] of spans.slice(1)) {
    if (s <= ce) ce = Math.max(ce, e);
    else {
      total += ce - cs;
      [cs, ce] = [s, e];
    }
  }
  total += ce - cs;
  return total > 0 ? Math.min(total, 45) : null;
}

const CITIES = [
  "الرياض", "جده", "الدمام", "الخبر", "الظهران", "مكه", "المدينه المنوره", "الطايف", "تبوك", "ابها", "خميس مشيط", "بريده", "القصيم", "حايل", "جازان", "جيزان", "نجران", "الجبيل", "الاحساء", "الهفوف", "ينبع", "القطيف", "الخرج", "الباحه", "عرعر", "سكاكا", "الجوف",
  "دبي", "ابوظبي", "ابو ظبي", "الشارقه", "الدوحه", "الكويت", "المنامه", "البحرين", "مسقط", "السعوديه", "المملكه العربيه السعوديه",
  "riyadh", "jeddah", "dammam", "khobar", "dhahran", "makkah", "mecca", "madinah", "medina", "taif", "tabuk", "abha", "buraydah", "qassim", "hail", "jazan", "jizan", "najran", "jubail", "al ahsa", "hofuf", "yanbu", "qatif", "kharj",
  "dubai", "abu dhabi", "sharjah", "doha", "kuwait", "manama", "bahrain", "muscat", "saudi arabia", "ksa", "uae", "qatar", "oman",
];
/** Finds a GCC city/country near the top of an uploaded resume (where contact details live). */
export function detectLocation(resumeNorm: string): string {
  const head = " " + resumeNorm.split(/\n/).slice(0, 25).join(" ").replace(/[^\p{L}\p{N}]+/gu, " ") + " ";
  return CITIES.find((c) => head.includes(` ${c} `)) ?? "";
}

export function findSections(norm: string) {
  const lines = norm.split(/\n/).map((l) => l.trim()).filter(Boolean);
  // a heading is a short line that matches a section name
  // a heading starts with the section name and is a few words long («المهارات التقنية»), not a sentence that mentions it
  const isHeading = (l: string, re: RegExp) =>
    l.length <= 40 && l.split(/\s+/).length <= 5 && new RegExp(`^[^\\p{L}]*${re.source}`, "u").test(l);
  const found = Object.fromEntries(
    (Object.keys(SECTION_PATTERNS) as (keyof typeof SECTION_PATTERNS)[]).map((k) => [k, lines.some((l) => isHeading(l, SECTION_PATTERNS[k]))]),
  ) as Record<keyof typeof SECTION_PATTERNS, boolean>;
  // summary text = lines after the summary heading until the next heading
  let summary = "";
  const i = lines.findIndex((l) => isHeading(l, SECTION_PATTERNS.summary));
  if (i >= 0) {
    for (const l of lines.slice(i + 1)) {
      if ((Object.values(SECTION_PATTERNS) as RegExp[]).some((re) => isHeading(l, re))) break;
      summary += l + " ";
      if (summary.length > 1200) break;
    }
  }
  // Many resumes open with a profile paragraph under the name and contact details, with no heading.
  let summaryUnlabeled = false;
  if (i < 0) {
    const firstHeading = lines.findIndex((l) => (Object.values(SECTION_PATTERNS) as RegExp[]).some((re) => isHeading(l, re)));
    const top = lines.slice(0, firstHeading < 0 ? Math.min(lines.length, 15) : firstHeading);
    // the first run of sentence-like lines; «Title - Company» lines belong to the experience list
    const isProse = (l: string) => l.length >= 25 && !/@|https?:|\d{6,}|\s[-–|]\s/.test(l) && (l.match(/[\p{L}]+/gu) ?? []).length >= 5;
    const start = top.findIndex(isProse);
    const prose: string[] = [];
    for (const l of start < 0 ? [] : top.slice(start)) {
      if (!isProse(l)) break;
      prose.push(l);
      if (/[.!؟]$/.test(l.replace(/_+/g, "").trim()) || /_{3,}/.test(l)) break;
    }
    const text = prose.join(" ").replace(/_{3,}/g, " ").replace(/\s+/g, " ").trim();
    if (prose.length && (text.match(/[\p{L}]+/gu) ?? []).length >= 25) {
      summary = text.slice(0, 1200);
      summaryUnlabeled = true;
    }
  }
  return { found, summary: summary.trim(), summaryUnlabeled };
}

const TITLE_LABEL = /(مسمي الوظيفه|المسمي الوظيفي|اسم الوظيفه|الوظيفه المطلوبه|job title|position title|role title)/;
const AD_HEADING = /^(الوصف الوظيفي|وصف الوظيفه|الواجبات|المهام|المسوليات|المسووليات|المسيوليات|نبذه|عن الشركه|عن الوظيفه|المتطلبات|الموهلات|المهارات المطلوبه|job description|description|about (the )?(role|job|company)|responsibilities|requirements|overview)(?=\s|:|$)/; // not \b: it never matches after Arabic letters

/** The job title: after a «مسمى الوظيفة» / "Job title" label, else the first line that is not a section heading. */
export function guessJobTitle(text: string): string {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const n = normalizeText(lines[i]);
    if (!TITLE_LABEL.test(n)) continue;
    const after = lines[i].split(/[:：]/)[1]?.trim();
    if (after && after.length <= 80) return after;
    const next = lines[i + 1];
    if (next && next.length <= 80) return next;
  }
  return lines.find((l) => l.length > 2 && l.length <= 80 && !AD_HEADING.test(normalizeText(l).replace(/[:：]/g, "").trim())) ?? "";
}

function titleTokens(s: string) {
  return tokenize(normalizeText(s))
    .filter((t) => !isGeneric(t))
    .map(stem)
    .filter((t) => t.length >= 2);
}

export function analyzeResume(resume: ResumeInput, job: JobInput): AnalysisResult {
  const rawText = resume.source === "upload" ? repairExtractedArabic(resume.text) : resume.text;
  const norm = normalizeText(rawText);
  const idx = indexText(rawText);
  const jobNorm = normalizeText(job.text);
  const st = resume.structured;
  const criteria: Criterion[] = [];
  const strengths: Note[] = [];
  const weaknesses: Note[] = [];
  const recs: Note[] = [];

  // ---- 1. Keywords ----
  const jobKeywords = extractJobKeywords(job.text);
  const kwResults = jobKeywords.map((k) => ({ ...k, found: keywordFound(idx, k) }));
  const totalW = kwResults.reduce((n, k) => n + k.weight, 0);
  const foundW = kwResults.filter((k) => k.found).reduce((n, k) => n + k.weight, 0);
  const kwCoverage = totalW ? foundW / totalW : 0;
  const missingKw = kwResults.filter((k) => !k.found).sort((a, b) => b.weight - a.weight).map((k) => k.term);
  criteria.push({
    id: "keywords",
    score: round1(WEIGHTS.keywords * kwCoverage),
    max: WEIGHTS.keywords,
    facts: { found: kwResults.filter((k) => k.found).length, total: kwResults.length, coveragePct: Math.round(kwCoverage * 100) },
  });
  if (kwResults.length && kwCoverage >= 0.75) strengths.push({ code: "keywords_strong", params: { pct: Math.round(kwCoverage * 100) } });
  if (kwResults.length && kwCoverage < 0.5) weaknesses.push({ code: "keywords_weak", params: { pct: Math.round(kwCoverage * 100) } });

  // ---- 2. Skills (hard skills/tools/certifications from the dictionary) ----
  const jobSkills = kwResults.filter((k) => k.groupId && k.category !== "soft");
  let skillScore: number;
  let skillFacts: Criterion["facts"];
  if (jobSkills.length) {
    const found = jobSkills.filter((k) => k.found);
    skillScore = (WEIGHTS.skills * found.length) / jobSkills.length;
    skillFacts = { found: found.length, total: jobSkills.length, missing: jobSkills.filter((k) => !k.found).map((k) => k.term) };
    if (found.length === jobSkills.length) strengths.push({ code: "skills_all", params: { n: found.length } });
    else if (found.length / jobSkills.length >= 0.5) strengths.push({ code: "skills_most", params: { found: found.length, total: jobSkills.length } });
    if (found.length < jobSkills.length) recs.push({ code: "add_skills", params: { items: jobSkills.filter((k) => !k.found).sort((a, b) => b.weight - a.weight).map((k) => k.term).slice(0, 8) } });
  } else {
    // job ad names no known hard skills: fall back to keyword coverage
    skillScore = WEIGHTS.skills * kwCoverage;
    skillFacts = { found: 0, total: 0, missing: [], fallback: true };
  }
  // Keyword advice lists only what the skills advice above doesn't already cover.
  const skillTerms = new Set(jobSkills.map((k) => k.term));
  const otherMissing = missingKw.filter((term) => !skillTerms.has(term));
  if (otherMissing.length) recs.unshift({ code: "add_keywords", params: { items: otherMissing.slice(0, 8) } });
  const resumeSkillCount = findSkillGroups(idx).length;
  if (resumeSkillCount < 4) recs.push({ code: "list_more_skills" });
  criteria.push({ id: "skills", score: round1(skillScore), max: WEIGHTS.skills, facts: skillFacts });

  // ---- 3. Experience relevance (title 8 + years 7) ----
  const jobTitle = (job.title ?? "").trim() || guessJobTitle(job.text);
  const jt = new Set(titleTokens(jobTitle));
  const resumeTitles = st ? [st.targetTitle, ...st.jobTitles] : rawText.split(/\r?\n/).slice(0, 40);
  let titleRatio = 0;
  for (const t of resumeTitles) {
    const tt = titleTokens(t);
    if (!tt.length || !jt.size) continue;
    const overlap = tt.filter((x) => jt.has(x)).length / jt.size;
    titleRatio = Math.max(titleRatio, overlap);
  }
  const reqYears = requiredYears(jobNorm);
  const haveYears = st?.yearsOfExperience ?? inferYears(norm);
  let yearsScore: number;
  if (reqYears === null) yearsScore = haveYears !== null && haveYears > 0 ? 7 : 4;
  else if (haveYears === null) yearsScore = 2;
  else yearsScore = 7 * Math.min(1, haveYears / reqYears);
  const titleScore = jt.size ? 8 * Math.min(1, titleRatio) : 5;
  criteria.push({
    id: "experience",
    score: round1(clamp(titleScore + yearsScore, WEIGHTS.experience)),
    max: WEIGHTS.experience,
    facts: { jobTitle, titleMatchPct: Math.round(titleRatio * 100), requiredYears: reqYears, resumeYears: haveYears },
  });
  if (jt.size && titleRatio < 0.5) recs.push({ code: "align_title", params: { title: jobTitle } });
  if (reqYears !== null && haveYears !== null && haveYears < reqYears) weaknesses.push({ code: "years_short", params: { have: haveYears, need: reqYears } });
  if (reqYears !== null && haveYears === null) recs.push({ code: "show_dates", params: { need: reqYears } });
  if (reqYears !== null && haveYears !== null && haveYears >= reqYears) strengths.push({ code: "years_ok", params: { have: haveYears, need: reqYears } });

  // ---- 4. Education ----
  const reqLevel = degreeLevel(jobNorm);
  const haveLevel = st ? Math.max(0, ...st.degrees.map((d) => degreeLevel(normalizeText(d)))) : degreeLevel(norm);
  const hasEducation = st ? st.sectionCount.education > 0 : findSections(norm).found.education;
  let eduScore: number;
  if (reqLevel === 0) eduScore = hasEducation ? 10 : 6;
  else if (haveLevel >= reqLevel) eduScore = 10;
  else if (haveLevel > 0) eduScore = 5;
  else eduScore = hasEducation ? 4 : 1;
  criteria.push({ id: "education", score: eduScore, max: WEIGHTS.education, facts: { requiredLevel: reqLevel, resumeLevel: haveLevel, hasEducation } });
  if (reqLevel > 0 && haveLevel >= reqLevel) strengths.push({ code: "degree_ok" });
  else if (reqLevel === 0 && haveLevel > 0) strengths.push({ code: "degree_stated" });
  if (reqLevel > 0 && haveLevel < reqLevel) {
    if (haveLevel === 0) recs.push({ code: "state_degree" });
    else weaknesses.push({ code: "degree_below", params: { need: reqLevel } });
  }

  // ---- 5. Summary quality ----
  const sections = findSections(norm);
  const summary = st ? st.summary : sections.summary;
  const sIdx = indexText(summary);
  const sumKw = kwResults.filter((k) => k.variants.some((v) => containsPhrase(sIdx, v))).length;
  let sumScore = 0;
  if (summary.length >= 80) sumScore += 1;
  if (summary.length >= 150 && summary.length <= 900) sumScore += 1;
  if (sumKw >= 2) sumScore += 2;
  else if (sumKw === 1) sumScore += 1;
  if (jt.size && titleTokens(summary).some((x) => jt.has(x))) sumScore += 1;
  criteria.push({ id: "summary", score: clamp(sumScore, WEIGHTS.summary), max: WEIGHTS.summary, facts: { length: summary.length, keywordsInSummary: sumKw } });
  if (!summary) recs.push({ code: "add_summary" });
  else if (summary.length < 150) recs.push({ code: "extend_summary" });
  if (summary && sumKw < 2 && missingKw.length + kwResults.length > 0) recs.push({ code: "summary_keywords" });

  // ---- 6. Contact details ----
  const email = st?.email || /[\w.+-]+@[\w-]+\.[\w.]+/.exec(rawText)?.[0] || "";
  const phone = st?.phone || /(\+?\d[\d\s-]{7,}\d)/.exec(rawText)?.[0] || "";
  const location = st?.location || (st ? "" : detectLocation(norm));
  const linkedin = st?.linkedin || (/linkedin\.com/i.test(rawText) ? "linkedin" : "");
  const contactScore = (email ? 2 : 0) + (phone ? 2 : 0) + (location || linkedin ? 1 : 0);
  criteria.push({ id: "contact", score: contactScore, max: WEIGHTS.contact, facts: { email: !!email, phone: !!phone, location: !!location, linkedin: !!linkedin } });
  if (!email) recs.push({ code: "add_email" });
  if (!phone) recs.push({ code: "add_phone" });
  if (contactScore === WEIGHTS.contact) strengths.push({ code: "contact_complete" });

  // ---- 7. Format & parseability ----
  let fmt: number;
  const fmtFacts: Criterion["facts"] = { textLength: rawText.length };
  if (resume.source === "builder") {
    fmt = 10;
    fmtFacts.builder = true;
  } else {
    const letters = (rawText.match(/[\p{L}]/gu) ?? []).length;
    const presentationForms = (rawText.match(/[ﭐ-﷿ﹰ-﻿]/g) ?? []).length;
    const standard = (["experience", "education", "skills"] as const).filter((k) => sections.found[k]).length;
    fmt = 0;
    if (rawText.length >= 300) fmt += 3;
    else if (rawText.length >= 100) fmt += 1;
    fmt += Math.round((4 * standard) / 3);
    if (letters > 0 && presentationForms / letters < 0.02) fmt += 2;
    if (rawText.length >= 300 && rawText.length <= 20000) fmt += 1;
    Object.assign(fmtFacts, { standardSections: standard, garbled: letters > 0 && presentationForms / letters >= 0.02 });
    if (rawText.length < 100) weaknesses.push({ code: "text_not_extractable" });
    if (standard < 3) recs.push({ code: "standard_headings", params: { missing: (["experience", "education", "skills"] as const).filter((k) => !sections.found[k]) } });
    if (resume.fileType === "pdf" && /[؀-ۿ]/.test(rawText)) recs.push({ code: "docx_for_arabic" });
  }
  criteria.push({ id: "format", score: clamp(fmt, WEIGHTS.format), max: WEIGHTS.format, facts: fmtFacts });
  if (resume.source === "upload" && fmt >= 9) strengths.push({ code: "format_ok" });
  if (summary && sumScore >= 4) strengths.push({ code: "summary_ok" });

  const score = Math.round(clamp(criteria.reduce((n, c) => n + c.score, 0), 100));
  return {
    score,
    criteria,
    keywords: kwResults.map((k) => ({ term: k.term, category: k.category, found: k.found, weight: round1(k.weight) })),
    strengths,
    weaknesses,
    recommendations: recs,
    engineVersion: ENGINE_VERSION,
  };
}
