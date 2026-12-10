import { extractJobKeywords, keywordFound } from "@/lib/ats/keywords";
import { guessJobTitle } from "@/lib/ats/engine";
import { indexText } from "@/lib/ats/normalize";
import type { ResumeDoc } from "@/lib/resume/schema";
import { resumeFacts } from "./facts";
import { rewriteBullet, splitBullets } from "./rewrite";
import { article, certAr, certEn, rankSkills, sentence } from "./summary";

export type CoverLetterInput = { company?: string; jobTitle?: string; jobText?: string; locale?: "ar" | "en" };

const PLACEHOLDER = {
  ar: { company: "[اسم الجهة]", title: "[المسمى الوظيفي]" },
  en: { company: "[Company name]", title: "[Job title]" },
};

/**
 * Drafts a cover letter from the resume's facts. Unknown details become
 * visible [placeholders] for the user to fill — never guesses.
 */
export function draftCoverLetter(doc: ResumeDoc, input: CoverLetterInput = {}): string {
  const f = resumeFacts(doc);
  const locale = input.locale ?? doc.locale;
  const P = PLACEHOLDER[locale];
  const company = input.company?.trim() || P.company;
  const jobTitle = input.jobTitle?.trim() || (input.jobText ? guessJobTitle(input.jobText) : "") || P.title;

  // Highlights: the user's own bullets from the latest role, job-relevant ones first.
  const kws = input.jobText?.trim() ? extractJobKeywords(input.jobText) : [];
  const relevance = (s: string) => kws.reduce((n, k) => n + (keywordFound(indexText(s), k) ? k.weight : 0), 0);
  const bullets = f.latest ? [...splitBullets(f.latest.achievements), ...splitBullets(f.latest.responsibilities)] : [];
  const highlights = bullets
    .map((b, i) => ({ b: rewriteBullet(b, locale).suggestion, i, w: relevance(b) }))
    .filter((x) => x.b.length >= 10 && x.b.length <= 200)
    .sort((a, b) => b.w - a.w || a.i - b.i)
    .slice(0, 2)
    .map((x) => x.b);
  const skills = rankSkills(f.skills, input.jobText).slice(0, 4);
  const matching = kws.length ? skills.filter((s) => kws.some((k) => keywordFound(indexText(s), k))) : [];
  const skillLine = (matching.length ? matching : skills).slice(0, 4);
  const sep = locale === "ar" ? "، " : ", ";
  const lines: string[] = [];

  if (locale === "ar") {
    lines.push(`السادة/ ${company} المحترمين،`, "", "السلام عليكم ورحمة الله وبركاته،", "");
    lines.push(`أتقدم بطلب الالتحاق بوظيفة «${jobTitle}» لديكم.`);
    const role = f.latest?.job_title.trim() || f.title;
    const yearsAr = f.years === null ? "" : f.years === 1 ? "سنة" : f.years === 2 ? "سنتين" : f.years <= 10 ? `${f.years} سنوات` : `${f.years} سنة`;
    const intro: string[] = [];
    if (role) intro.push(f.latest?.company ? `${f.current ? "أشغل حالياً" : "شغلت مؤخراً"} وظيفة «${role}» لدى ${f.latest.company}` : `أعمل في وظيفة «${role}»`);
    if (yearsAr) intro.push(`ولدي خبرة ${yearsAr}${f.field ? ` في مجال ${f.field}` : ""}`);
    if (intro.length) lines.push(intro.join("، ") + ".");
    if (highlights.length) {
      lines.push("", "ومن أبرز مهامي وإنجازاتي:");
      highlights.forEach((h) => lines.push(`- ${h}`));
    }
    if (skillLine.length) lines.push("", matching.length ? `وأمتلك مهارات تتصل بمتطلبات الوظيفة، منها: ${skillLine.join(sep)}.` : `ومن مهاراتي: ${skillLine.join(sep)}.`);
    if (f.degree) lines.push(`كما أحمل مؤهل ${f.degree}${f.certifications[0] ? ` و${certAr(f.certifications[0])}` : ""}.`);
    lines.push("", "أرحب بفرصة مقابلتكم لمناقشة ما يمكنني تقديمه، وتجدون سيرتي الذاتية مرفقة.", "", "وتفضلوا بقبول فائق الاحترام والتقدير،");
  } else {
    lines.push(company === P.company ? "Dear Hiring Manager," : `Dear ${company} Hiring Team,`, "");
    lines.push(`I am writing to apply for the ${jobTitle} position${company === P.company ? "" : ` at ${company}`}.`);
    const role = f.latest?.job_title.trim() || f.title;
    const intro: string[] = [];
    if (role) intro.push(f.latest?.company ? `${f.current ? "I currently work" : "I most recently worked"} as ${article(role)} ${role} at ${f.latest.company}` : `I work as ${article(role)} ${role}`);
    if (f.years !== null) intro.push(`with ${f.years}+ year${f.years === 1 ? "" : "s"} of experience${f.field ? ` in ${f.field}` : ""}`);
    if (intro.length) lines.push(sentence(intro.join(", ")));
    if (highlights.length) {
      lines.push("", "Highlights from my recent work:");
      highlights.forEach((h) => lines.push(`- ${h}`));
    }
    if (skillLine.length) lines.push("", matching.length ? `My skills relevant to this role include ${skillLine.join(sep)}.` : `My key skills include ${skillLine.join(sep)}.`);
    if (f.degree) lines.push(sentence(`I hold ${article(f.degree)} ${f.degree}${f.certifications[0] ? ` and ${certEn(f.certifications[0])}` : ""}`));
    lines.push("", "I would welcome the opportunity to discuss how I can contribute to your team. My resume is attached for your review.", "", "Sincerely,");
  }
  lines.push(f.name || (locale === "ar" ? "[الاسم]" : "[Your name]"));
  const contact = [f.phone, f.email].filter(Boolean).join(" | ");
  if (contact) lines.push(contact);
  return lines.join("\n");
}
