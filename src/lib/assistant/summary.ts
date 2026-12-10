import { extractJobKeywords, keywordFound } from "@/lib/ats/keywords";
import { indexText } from "@/lib/ats/normalize";
import type { ResumeDoc } from "@/lib/resume/schema";
import { resumeFacts, type ResumeFacts } from "./facts";

export type SummaryDraft =
  | { ok: true; text: string; factsUsed: { key: FactKey; value: string }[] }
  | { ok: false; reason: "need_title" };
export type FactKey = "title" | "years" | "field" | "company" | "skills" | "degree" | "certifications" | "languages";

const joinList = (items: string[], locale: "ar" | "en") => {
  if (items.length <= 1) return items.join("");
  if (locale === "ar") return items.slice(0, -1).join("، ") + " و" + items[items.length - 1];
  return items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
};

/** "a" / "an": vowel sound at the start (incl. acronyms like MBA, MSc, SAP said letter by letter). */
export function article(phrase: string): "a" | "an" {
  const w = phrase.trim().split(/\s+/)[0] ?? "";
  if (/^[A-Z]{2,}/.test(w) || /^M(Sc|S|A|BA|Eng)\b/.test(w)) return /^[AEFHILMNORSX]/.test(w) ? "an" : "a";
  if (/^(uni|use|usu|eu|one)/i.test(w)) return "a";
  if (/^(hour|honou?r)/i.test(w)) return "an";
  return /^[aeiou]/i.test(w) ? "an" : "a";
}

/** Ends a sentence with one full stop («Co.» stays «Co.», not «Co..»). */
export const sentence = (s: string) => (/[.!?؟]$/.test(s.trim()) ? s.trim() : s.trim() + ".");
/** «شهادة SOCPA» stays as is; «SOCPA» becomes «شهادة SOCPA». */
export const certAr = (c: string) => (/^(شهاده|شهادة|زماله|زمالة|رخصه|رخصة)/.test(c) ? c : `شهادة ${c}`);
/** "SOCPA Certificate" stays; "CPA" becomes "the CPA certification". */
export const certEn = (c: string) => (/(certif|licen|fellowship|diploma)/i.test(c) ? `the ${c}` : `the ${c} certification`);

/** Puts the skills the job ad asks for first (only skills the user already listed). */
export function rankSkills(skills: string[], jobText?: string): string[] {
  if (!jobText?.trim()) return skills;
  const kws = extractJobKeywords(jobText);
  const score = (s: string) => {
    const idx = indexText(s);
    return kws.reduce((n, k) => n + (keywordFound(idx, k) ? k.weight : 0), 0);
  };
  return skills
    .map((s, i) => ({ s, i, w: score(s) }))
    .sort((a, b) => b.w - a.w || a.i - b.i)
    .map((x) => x.s);
}

/**
 * Drafts a 2–4 sentence professional summary from the resume's own facts.
 * Neutral wording (no gendered Arabic forms, no first-person boasting), and no
 * fact that the user did not enter. With a job ad, matching skills come first.
 */
export function draftSummary(doc: ResumeDoc, jobText?: string, factsIn?: ResumeFacts): SummaryDraft {
  const f = factsIn ?? resumeFacts(doc);
  if (!f.title) return { ok: false, reason: "need_title" };
  const used: { key: FactKey; value: string }[] = [{ key: "title", value: f.title }];
  const skills = rankSkills(f.skills, jobText).slice(0, 5);
  const company = f.latest?.company.trim() ?? "";
  const parts: string[] = [];

  if (f.locale === "ar") {
    let first = f.title;
    if (f.years !== null) {
      first += f.years === 1 ? " بخبرة سنة" : f.years === 2 ? " بخبرة سنتين" : f.years <= 10 ? ` بخبرة ${f.years} سنوات` : ` بخبرة ${f.years} سنة`;
      used.push({ key: "years", value: String(f.years) });
    }
    if (f.field) {
      first += ` في مجال ${f.field}`;
      used.push({ key: "field", value: f.field });
    }
    if (company) {
      first += f.current ? `، وجهة العمل الحالية: ${company}` : `، وآخر جهة عمل: ${company}`;
      used.push({ key: "company", value: company });
    }
    parts.push(sentence(first));
    if (skills.length) {
      parts.push(`مهارات أساسية: ${joinList(skills, "ar")}.`);
      used.push({ key: "skills", value: skills.join("، ") });
    }
    const quals = [f.degree && `المؤهل: ${f.degree}`, f.certifications.length ? `الشهادات المهنية: ${f.certifications.slice(0, 2).join("، ")}` : ""].filter(Boolean);
    if (f.degree) used.push({ key: "degree", value: f.degree });
    if (f.certifications.length) used.push({ key: "certifications", value: f.certifications.slice(0, 2).join("، ") });
    if (quals.length) parts.push(quals.join("، ") + ".");
    if (f.languages.length >= 2) {
      parts.push(`اللغات: ${joinList(f.languages, "ar")}.`);
      used.push({ key: "languages", value: f.languages.join("، ") });
    }
  } else {
    let first = f.title;
    if (f.years !== null) {
      first += ` with ${f.years}+ year${f.years === 1 ? "" : "s"} of experience`;
      used.push({ key: "years", value: String(f.years) });
    }
    if (f.field) {
      first += `${f.years !== null ? " in" : " in the field of"} ${f.field}`;
      used.push({ key: "field", value: f.field });
    }
    if (company) {
      first += f.current ? `, currently at ${company}` : `, most recently at ${company}`;
      used.push({ key: "company", value: company });
    }
    parts.push(sentence(first));
    if (skills.length) {
      parts.push(`Key skills include ${joinList(skills, "en")}.`);
      used.push({ key: "skills", value: skills.join(", ") });
    }
    if (f.degree) {
      parts.push(sentence(`Holds ${article(f.degree)} ${f.degree}${f.certifications.length ? ` and ${f.certifications.slice(0, 2).map(certEn).join(" and ")}` : ""}`));
      used.push({ key: "degree", value: f.degree });
      if (f.certifications.length) used.push({ key: "certifications", value: f.certifications.slice(0, 2).join(", ") });
    } else if (f.certifications.length) {
      parts.push(`Certifications: ${f.certifications.slice(0, 2).join(", ")}.`);
      used.push({ key: "certifications", value: f.certifications.slice(0, 2).join(", ") });
    }
    if (f.languages.length >= 2) {
      parts.push(`Languages: ${joinList(f.languages, "en")}.`);
      used.push({ key: "languages", value: f.languages.join(", ") });
    }
  }
  return { ok: true, text: parts.join(" "), factsUsed: used };
}
