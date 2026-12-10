import { analyzeResume, guessJobTitle } from "@/lib/ats/engine";
import { resumeDocToInput } from "@/lib/ats/from-doc";
import { normalizeText, stem, tokenize } from "@/lib/ats/normalize";
import { isGeneric } from "@/lib/ats/stopwords";
import { resumeDocSchema, type ResumeDoc, type SkillCategory } from "@/lib/resume/schema";
import { suggestSkills, type SkillSuggestion } from "./skills";
import { draftSummary, rankSkills } from "./summary";

/**
 * A tailoring plan is a list of proposals. Each is explained and nothing is
 * applied until the user ticks it. Proposals that could be untrue for the user
 * (adding a skill only the job ad mentions, changing the target title) start
 * unticked and say so.
 */
export type Proposal =
  | { id: "summary"; kind: "summary"; before: string; after: string; defaultOn: boolean }
  | { id: "reorder_skills"; kind: "reorder_skills"; before: string[]; after: string[]; defaultOn: boolean }
  | { id: `own_skill:${string}`; kind: "own_skill"; skill: SkillSuggestion; defaultOn: boolean }
  | { id: `job_skill:${string}`; kind: "job_skill"; skill: SkillSuggestion; defaultOn: boolean }
  | { id: "title"; kind: "title"; before: string; after: string; defaultOn: boolean };

export type TailorPlan = { jobTitle: string; scoreBefore: number; proposals: Proposal[] };

const titleStems = (s: string) => new Set(tokenize(normalizeText(s)).filter((t) => !isGeneric(t)).map(stem));

export function tailorPlan(doc: ResumeDoc, jobText: string, jobTitleIn?: string): TailorPlan {
  const jobTitle = jobTitleIn?.trim() || guessJobTitle(jobText);
  const scoreBefore = analyzeResume(resumeDocToInput(doc), { text: jobText, title: jobTitle }).score;
  const proposals: Proposal[] = [];

  const sum = draftSummary(doc, jobText);
  if (sum.ok && sum.text.trim() !== doc.professional_summary.trim()) {
    // Replacing a summary the user wrote is their call: on only when they have none.
    proposals.push({ id: "summary", kind: "summary", before: doc.professional_summary, after: sum.text, defaultOn: !doc.professional_summary.trim() });
  }

  const names = doc.skills.map((s) => s.name).filter((n) => n.trim());
  const ranked = rankSkills(names, jobText);
  if (ranked.join("\n") !== names.join("\n")) proposals.push({ id: "reorder_skills", kind: "reorder_skills", before: names, after: ranked, defaultOn: true });

  const { fromExperience, jobOnly } = suggestSkills(doc, jobText);
  for (const s of fromExperience) proposals.push({ id: `own_skill:${s.groupId}`, kind: "own_skill", skill: s, defaultOn: true });
  for (const s of jobOnly) proposals.push({ id: `job_skill:${s.groupId}`, kind: "job_skill", skill: s, defaultOn: false });

  if (jobTitle) {
    const jt = titleStems(jobTitle);
    const mine = titleStems(doc.target_job_title);
    const overlap = [...jt].filter((x) => mine.has(x)).length;
    if (jt.size && overlap / jt.size < 0.5) proposals.push({ id: "title", kind: "title", before: doc.target_job_title, after: jobTitle.slice(0, 150), defaultOn: false });
  }
  return { jobTitle, scoreBefore, proposals };
}

/** Applies the ticked proposals (re-derived on the server, never trusted from the client). */
export function applyPlan(doc: ResumeDoc, plan: TailorPlan, selected: Set<string>): ResumeDoc {
  const next: ResumeDoc = structuredClone(doc);
  for (const p of plan.proposals) {
    if (!selected.has(p.id)) continue;
    if (p.kind === "summary") next.professional_summary = p.after;
    if (p.kind === "title") next.target_job_title = p.after;
    if (p.kind === "reorder_skills") {
      const order = new Map(p.after.map((n, i) => [n, i]));
      next.skills = [...next.skills].sort((a, b) => (order.get(a.name) ?? 999) - (order.get(b.name) ?? 999));
    }
    if (p.kind === "own_skill" || p.kind === "job_skill") {
      const exists = next.skills.some((s) => s.name.trim().toLowerCase() === p.skill.name.toLowerCase());
      if (!exists && next.skills.length < 120) next.skills.push({ name: p.skill.name.slice(0, 80), category: p.skill.category as SkillCategory });
    }
  }
  return resumeDocSchema.parse(next);
}
