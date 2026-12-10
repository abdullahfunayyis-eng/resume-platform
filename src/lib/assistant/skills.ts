import { extractJobKeywords, findSkillGroups, keywordFound } from "@/lib/ats/keywords";
import { containsPhrase, indexText, phraseStems } from "@/lib/ats/normalize";
import { SKILL_GROUPS, type SkillGroup } from "@/lib/ats/skills";
import { isBlankEntry, type ResumeDoc, type SkillCategory } from "@/lib/resume/schema";

export type SkillSuggestion = { name: string; category: SkillCategory; groupId: string };
export type SkillSuggestions = {
  /** named in the user's own experience/projects/summary but missing from the skills list */
  fromExperience: SkillSuggestion[];
  /** asked for by the job ad and absent from the whole resume: add ONLY if the user really has it */
  jobOnly: SkillSuggestion[];
};

const toCategory = (g: SkillGroup): SkillCategory => (g.category === "soft" ? "soft" : g.category === "tool" || g.category === "technical" ? "technical" : "professional");

const ACRONYMS = new Set(["sap", "erp", "crm", "sql", "ifrs", "vat", "gosi", "kpi", "hr", "it", "ui", "ux", "api", "aws", "pmp", "cpa", "cma", "socpa", "bi"]);
const englishLabel = (s: string) =>
  s
    .split(" ")
    .map((w) => (ACRONYMS.has(w) ? w.toUpperCase() : w[0]?.toUpperCase() + w.slice(1)))
    .join(" ");

/** The dictionary's canonical name, in the resume's language (clean, no prefixes). */
function labelIn(locale: "ar" | "en", g: SkillGroup): string {
  if (locale === "ar") return g.category === "tool" && g.en[0] ? englishLabel(g.en[0]) : (g.ar[0] ?? englishLabel(g.en[0]));
  return englishLabel(g.en[0] ?? g.ar[0]);
}

/** Suggests skills from the user's own text, and lists job skills they may (or may not) have. */
export function suggestSkills(doc: ResumeDoc, jobText?: string): SkillSuggestions {
  const listed = indexText(doc.skills.map((s) => s.name).join("\n"));
  const isListed = (g: SkillGroup) => [...g.ar, ...g.en].some((t) => containsPhrase(listed, phraseStems(t)));
  const ownText = [
    doc.professional_summary,
    ...doc.experience.filter((e) => !isBlankEntry(e)).flatMap((e) => [e.job_title, e.responsibilities, e.achievements]),
    ...doc.projects.flatMap((p) => [p.name, p.role, p.description]),
    ...doc.certifications.map((c) => c.name),
  ].join("\n");
  const ownIdx = indexText(ownText);
  // certifications have their own section, so they are not proposed as skills
  const fromExperience = findSkillGroups(ownIdx)
    .filter((g) => g.category !== "certification" && !isListed(g))
    .map((g) => ({ name: labelIn(doc.locale, g), category: toCategory(g), groupId: g.id }));

  let jobOnly: SkillSuggestion[] = [];
  if (jobText?.trim()) {
    const have = new Set(fromExperience.map((s) => s.groupId));
    const whole = indexText(ownText + "\n" + doc.skills.map((s) => s.name).join("\n"));
    jobOnly = extractJobKeywords(jobText)
      .filter((k) => k.groupId && !have.has(k.groupId) && !keywordFound(whole, k))
      .map((k) => {
        const g = SKILL_GROUPS.find((x) => x.id === k.groupId);
        return { name: g ? labelIn(doc.locale, g) : k.term, category: g ? toCategory(g) : "professional", groupId: k.groupId! };
      });
  }
  return { fromExperience, jobOnly };
}
