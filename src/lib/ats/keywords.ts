import { containsPhrase, indexText, normalizeText, phraseStems, stem, tokenize, type Indexed } from "./normalize";
import { SKILL_GROUPS, type SkillCategory } from "./skills";
import { isGeneric } from "./stopwords";

export type JobKeyword = {
  /** label shown to the user (as written in the job ad when possible) */
  term: string;
  category: SkillCategory | "keyword";
  weight: number;
  /** each variant is a list of stems; any variant matching counts */
  variants: string[][];
  groupId?: string;
};

const REQ_HEADINGS = /(requirements?|qualifications?|must have|skills|what you|المتطلبات|المؤهلات|الشروط|المهارات|يشترط|متطلبات)/i;
const CATEGORY_WEIGHT: Record<SkillCategory | "keyword", number> = {
  technical: 3,
  tool: 3,
  domain: 3,
  certification: 3,
  language: 2,
  soft: 1,
  keyword: 1.5,
};
const MAX_KEYWORDS = 25;

/** Finds dictionary skills in any text (used for job ads and resumes). */
export function findSkillGroups(idx: Indexed) {
  return SKILL_GROUPS.filter((g) => [...g.ar, ...g.en].some((t) => containsPhrase(idx, phraseStems(t))));
}

/** Locates the surface form of a group's first matching term in the original text. */
function labelFor(original: string, terms: string[], fallback: string): string {
  // (fallback is chosen by the caller in the job ad's language)
  const norm = normalizeText(original);
  for (const t of terms) {
    const i = norm.indexOf(normalizeText(t));
    if (i >= 0) return original.slice(i, i + t.length).trim() || t;
  }
  return fallback;
}

/**
 * Extracts weighted keywords from a job ad:
 * 1) known skills (bilingual dictionary, with synonyms), 2) frequent terms/phrases.
 */
export function extractJobKeywords(jobText: string): JobKeyword[] {
  const idx = indexText(jobText);
  const out: JobKeyword[] = [];
  const covered = new Set<string>();
  const arabicJob = (jobText.match(/[\u0600-\u06FF]/g) ?? []).length > (jobText.match(/[A-Za-z]/g) ?? []).length;

  // 1) dictionary skills
  for (const g of findSkillGroups(idx)) {
    const terms = [...g.ar, ...g.en];
    const variants = terms.map(phraseStems).filter((v) => v.length);
    const freq = variants.reduce((n, v) => n + (containsPhrase(idx, v) ? 1 : 0), 0);
    out.push({
      term: labelFor(jobText, terms, (arabicJob ? g.ar[0] : g.en[0]) ?? g.en[0] ?? g.ar[0]),
      category: g.category,
      weight: CATEGORY_WEIGHT[g.category] + Math.min(1, (freq - 1) * 0.5),
      variants,
      groupId: g.id,
    });
    variants.flat().forEach((s) => covered.add(s));
  }

  // 2) frequent terms (uni/bigrams), boosted in requirement sections
  const counts = new Map<string, { n: number; label: string; stems: string[] }>();
  let boost = 1;
  for (const line of jobText.split(/\r?\n/)) {
    if (REQ_HEADINGS.test(line)) boost = 1.5;
    const toks = tokenize(normalizeText(line));
    const originalWords = line.match(/[\p{L}\p{N}][\p{L}\p{N}+#.\-]*/gu) ?? [];
    const keep = toks.map((t) => !isGeneric(t) && t.length >= 2 && !/^\d+$/.test(t));
    toks.forEach((t, i) => {
      if (!keep[i]) return;
      const s = stem(t);
      if (s.length < 3 && !/[+#]/.test(s)) return;
      const add = (key: string, label: string, stems: string[]) => {
        const c = counts.get(key);
        if (c) c.n += boost;
        else counts.set(key, { n: boost, label, stems });
      };
      add(s, originalWords[i] ?? t, [s]);
      if (i + 1 < toks.length && keep[i + 1]) {
        const s2 = stem(toks[i + 1]);
        if (s2.length >= 2) add(`${s} ${s2}`, `${originalWords[i] ?? t} ${originalWords[i + 1] ?? toks[i + 1]}`, [s, s2]);
      }
    });
  }
  const candidates = [...counts.values()]
    .filter((c) => c.stems.every((s) => !covered.has(s)))
    .filter((c) => c.n >= 1.5) // seen twice, or once in the requirements part
    .sort((a, b) => b.n - a.n || b.stems.length - a.stems.length);

  const chosen: typeof candidates = [];
  for (const c of candidates) {
    if (out.length + chosen.length >= MAX_KEYWORDS) break;
    // skip a single word already inside a chosen phrase (and vice versa keep the phrase)
    if (c.stems.length === 1 && chosen.some((x) => x.stems.length > 1 && x.stems.includes(c.stems[0]))) continue;
    chosen.push(c);
  }
  for (const c of chosen) {
    out.push({ term: c.label, category: "keyword", weight: CATEGORY_WEIGHT.keyword + Math.min(1.5, (c.n - 1.5) * 0.25), variants: [c.stems] });
  }
  return out.sort((a, b) => b.weight - a.weight).slice(0, MAX_KEYWORDS);
}

export const keywordFound = (idx: Indexed, k: JobKeyword) => k.variants.some((v) => containsPhrase(idx, v));
