import { resumeLabels, formatRange, formatMonth } from "@/lib/resume/labels";
import { isBlankEntry, SKILL_CATEGORIES, type ResumeDoc } from "@/lib/resume/schema";
import type { ResumeInput } from "./types";

/** Turns a builder resume into the engine's input: readable text + exact facts. */
export function resumeDocToInput(doc: ResumeDoc): ResumeInput {
  const L = resumeLabels[doc.locale];
  const p = doc.personal;
  const exp = doc.experience.filter((e) => !isBlankEntry(e));
  const edu = doc.education.filter((e) => !isBlankEntry(e));
  const lines: string[] = [p.full_name, doc.target_job_title, [p.email, p.phone, p.city, p.country, p.linkedin_url].filter(Boolean).join(" | ")];
  const add = (title: string, body: string[]) => {
    if (body.some((b) => b.trim())) lines.push("", title, ...body);
  };
  for (const key of doc.section_order) {
    if (key === "summary") add(L.sections.summary, [doc.professional_summary]);
    if (key === "experience")
      add(L.sections.experience, exp.flatMap((e) => [`${e.job_title} — ${e.company}`, formatRange(e.start_date, e.end_date, e.is_current, L.present), e.responsibilities, e.achievements]));
    if (key === "education") add(L.sections.education, edu.flatMap((e) => [[e.degree, e.major, e.institution, e.graduation_year].filter(Boolean).join(" — "), e.details]));
    if (key === "skills")
      add(L.sections.skills, SKILL_CATEGORIES.map((c) => doc.skills.filter((s) => s.category === c && s.name.trim()).map((s) => s.name).join(", ")));
    if (key === "certifications") add(L.sections.certifications, doc.certifications.filter((c) => c.name.trim()).map((c) => [c.name, c.issuer, formatMonth(c.issued_on)].filter(Boolean).join(" — ")));
    if (key === "languages") add(L.sections.languages, doc.languages.filter((l) => l.language.trim()).map((l) => `${l.language} (${L.levels[l.proficiency]})`));
    if (key === "projects") add(L.sections.projects, doc.projects.filter((x) => !isBlankEntry(x)).flatMap((x) => [`${x.name} — ${x.role}`, x.description]));
  }

  // Years: stated value, else the span of experience dates (overlaps merged).
  let years: number | null = doc.years_of_experience ? Number(doc.years_of_experience) : null;
  if (years === null) {
    const now = new Date();
    const ranges = exp
      .filter((e) => e.start_date)
      .map((e) => [new Date(e.start_date).getTime(), e.is_current || !e.end_date ? now.getTime() : new Date(e.end_date).getTime()] as const)
      .filter(([a, b]) => b > a)
      .sort((a, b) => a[0] - b[0]);
    let total = 0;
    let curStart = -1;
    let curEnd = -1;
    for (const [a, b] of ranges) {
      if (a > curEnd) {
        if (curEnd > curStart) total += curEnd - curStart;
        curStart = a;
        curEnd = b;
      } else curEnd = Math.max(curEnd, b);
    }
    if (curEnd > curStart) total += curEnd - curStart;
    years = total > 0 ? Math.round((total / (365.25 * 24 * 3600 * 1000)) * 10) / 10 : null;
  }

  return {
    text: lines.filter((l) => l !== undefined).join("\n"),
    source: "builder",
    locale: doc.locale,
    structured: {
      targetTitle: doc.target_job_title,
      jobTitles: exp.map((e) => e.job_title),
      summary: doc.professional_summary,
      yearsOfExperience: years,
      degrees: edu.map((e) => `${e.degree} ${e.major}`),
      email: p.email,
      phone: p.phone,
      location: [p.city, p.country].filter(Boolean).join(" "),
      linkedin: p.linkedin_url,
      sectionCount: { experience: exp.length, education: edu.length, skills: doc.skills.filter((s) => s.name.trim()).length },
    },
  };
}
