import { normalizeText } from "@/lib/ats/normalize";
import { resumeDocToInput } from "@/lib/ats/from-doc";
import { isBlankEntry, type Experience, type ResumeDoc } from "@/lib/resume/schema";

/**
 * Facts the assistant may use. Everything it writes is built from these —
 * it never adds a number, employer, degree or skill the user did not enter.
 */
export type ResumeFacts = {
  locale: "ar" | "en";
  name: string;
  title: string;
  field: string;
  years: number | null;
  latest: Experience | null;
  current: boolean;
  skills: string[];
  degree: string;
  certifications: string[];
  languages: string[];
  email: string;
  phone: string;
  /** all text the user wrote, used by the fact guard */
  sourceText: string;
};

const byRecent = (a: Experience, b: Experience) =>
  Number(b.is_current) - Number(a.is_current) || (b.end_date || b.start_date || "").localeCompare(a.end_date || a.start_date || "");

const DEGREE_RANK: [RegExp, number][] = [
  [/(دكتوراه|phd|doctor)/i, 4],
  [/(ماجستير|master|mba|msc)/i, 3],
  [/(بكالوريوس|بكالريوس|ليسانس|bachelor|bsc|b\.sc)/i, 2],
  [/(دبلوم|diploma|associate)/i, 1],
];
const rank = (s: string) => DEGREE_RANK.find(([re]) => re.test(s))?.[1] ?? 0;

export function resumeFacts(doc: ResumeDoc): ResumeFacts {
  const exp = doc.experience.filter((e) => !isBlankEntry(e)).sort(byRecent);
  const latest = exp[0] ?? null;
  const edu = doc.education.filter((e) => !isBlankEntry(e)).sort((a, b) => rank(`${b.degree} ${b.major}`) - rank(`${a.degree} ${a.major}`));
  const top = edu[0];
  const degree = top ? [top.degree, top.major].filter(Boolean).join(doc.locale === "ar" ? " في " : " in ").trim() : "";
  const input = resumeDocToInput(doc);
  const years = input.structured?.yearsOfExperience ?? null;
  return {
    locale: doc.locale,
    name: doc.personal.full_name.trim(),
    title: (doc.target_job_title || latest?.job_title || "").trim(),
    field: doc.career_field.trim(),
    years: years !== null && years >= 1 ? Math.floor(years) : null,
    latest,
    current: !!latest?.is_current,
    skills: doc.skills.map((s) => s.name.trim()).filter(Boolean),
    degree,
    certifications: doc.certifications.map((c) => c.name.trim()).filter(Boolean),
    languages: doc.languages.map((l) => l.language.trim()).filter(Boolean),
    email: doc.personal.email.trim(),
    phone: doc.personal.phone.trim(),
    sourceText: [input.text, years !== null ? String(Math.floor(years)) : ""].join("\n"),
  };
}

/**
 * Fact guard: lists numbers and Latin names/acronyms in `output` that do not
 * appear in `source`. Used on every AI-provider answer; a non-empty result
 * means the suggestion is rejected (it would invent facts).
 */
export function unsupportedFacts(source: string, output: string): string[] {
  const src = normalizeText(source);
  const out = normalizeText(output);
  const srcNums = new Set(src.match(/\d+(?:[.,]\d+)?/g) ?? []);
  const bad = new Set<string>();
  for (const n of out.match(/\d+(?:[.,]\d+)?/g) ?? []) if (!srcNums.has(n)) bad.add(n);
  // Proper nouns / acronyms in Latin script (companies, tools, certifications).
  // A capitalised word at a sentence start is ordinary English, so only acronyms count there.
  const srcWords = new Set(src.match(/[a-z][a-z0-9+#&-]*/g) ?? []);
  for (const m of output.matchAll(/\b([A-Z][a-zA-Z0-9+#&-]*)\b/g)) {
    const word = m[1];
    const acronym = /^[A-Z0-9+#&-]{2,}$/.test(word);
    const before = output.slice(0, m.index).trimEnd();
    const sentenceStart = before === "" || /[.!?:;\n•\-–—،؛(]$/.test(before);
    if (word.length < 2 || (sentenceStart && !acronym)) continue;
    const w = normalizeText(word);
    if (!srcWords.has(w) && !COMMON_EN.has(w)) bad.add(word);
  }
  return [...bad];
}

/** Capitalised words that are normal mid-sentence in English letters. */
const COMMON_EN = new Set(["i", "dear", "hiring", "manager", "sir", "madam", "sincerely", "regards", "january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december", "present", "linkedin", "cv"]);
