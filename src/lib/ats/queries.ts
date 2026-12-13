import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Criterion, Note } from "./types";

export type AnalysisListItem = { id: string; score: number; created_at: string; source: "upload" | "builder"; file_name: string | null; job_title: string | null; company: string | null };

export async function listAnalyses(limit = 10): Promise<AnalysisListItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("ats_analyses")
    .select("id, score, created_at, source, file_name, job_descriptions(title, company)")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map((a) => {
    const jd = Array.isArray(a.job_descriptions) ? a.job_descriptions[0] : a.job_descriptions;
    return { id: a.id, score: a.score, created_at: a.created_at, source: a.source, file_name: a.file_name, job_title: jd?.title ?? null, company: jd?.company ?? null };
  });
}

export type AnalysisReport = AnalysisListItem & {
  /** "general" = no job ad (free check only); otherwise a match against a job ad. */
  mode?: "general";
  resume_id: string | null;
  job_description_id: string | null;
  engine_version: string;
  criteria: Criterion[];
  strengths: Note[];
  weaknesses: Note[];
  recommendations: Note[];
  keywords: { keyword: string; category: string; found: boolean; weight: number }[];
};

export async function getAnalysis(id: string): Promise<AnalysisReport | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: a } = await supabase
    .from("ats_analyses")
    .select("id, score, created_at, source, file_name, resume_id, job_description_id, engine_version, breakdown, strengths, weaknesses, recommendations, job_descriptions(title, company), ats_keywords(keyword, category, found, weight)")
    .eq("id", id)
    .maybeSingle();
  if (!a) return null;
  const jd = Array.isArray(a.job_descriptions) ? a.job_descriptions[0] : a.job_descriptions;
  return {
    id: a.id,
    score: a.score,
    created_at: a.created_at,
    source: a.source,
    file_name: a.file_name,
    resume_id: a.resume_id,
    job_description_id: a.job_description_id,
    engine_version: a.engine_version,
    job_title: jd?.title ?? null,
    company: jd?.company ?? null,
    criteria: ((a.breakdown as { criteria?: Criterion[] })?.criteria ?? []) as Criterion[],
    strengths: (a.strengths ?? []) as Note[],
    weaknesses: (a.weaknesses ?? []) as Note[],
    recommendations: (a.recommendations ?? []) as Note[],
    keywords: [...(a.ats_keywords ?? [])].sort((x, y) => y.weight - x.weight),
  };
}
