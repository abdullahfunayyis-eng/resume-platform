import "server-only";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { loadFeedbackRows } from "./queries";
import { periodFor, recommendations, riyadhDate, summarize, type FeedbackRow, type ReportType, type Summary } from "./analytics";

export type ReportModel = {
  type: ReportType;
  lang: Locale;
  from: string;
  to: string;
  generatedAt: string;
  summary: Summary;
  /** Records for this report's focus (all, complaints only, suggestions only). */
  records: FeedbackRow[];
  execText: string;
  recommendationTexts: string[];
  strengthNames: string[];
  weaknessNames: string[];
};

const RECORD_LIMIT = 500;

/** Which records a report lists. Summary numbers always use the whole period. */
function focusOf(type: ReportType, rows: FeedbackRow[]): FeedbackRow[] {
  if (type === "complaints") return rows.filter((r) => r.kind === "complaint");
  if (type === "suggestions") return rows.filter((r) => r.kind === "suggestion");
  return rows;
}

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/** Builds one report from real rows in the period. Used by the preview, PDF and Excel. */
export async function buildReport(type: ReportType, lang: Locale, dict: Dictionary, custom?: { from?: string; to?: string }, now = new Date()): Promise<ReportModel> {
  const { from, to } = periodFor(type, now, custom);
  const rows = await loadFeedbackRows(from, to);
  const period = rows.filter((r) => riyadhDate(new Date(r.created_at)) >= from && riyadhDate(new Date(r.created_at)) <= to);
  const summary = summarize(period);
  const r = dict.feedback.admin.reports;
  const names = r.itemNames as Record<string, string>;

  const execText = summary.total === 0
    ? r.execNone
    : fill(r.execLine, {
        n: summary.total,
        sat: summary.avgSatisfaction === null ? "—" : summary.avgSatisfaction.toFixed(1),
        svc: summary.avgService === null ? "—" : summary.avgService.toFixed(1),
      });

  const recommendationTexts = recommendations(summary).map((rec) => fill(r.recCodes[rec.code as keyof typeof r.recCodes] as string, {
    ...(rec.params ?? {}),
    ...(rec.params?.item ? { item: names[String(rec.params.item)] ?? String(rec.params.item) } : {}),
    ...(rec.params?.topic ? { topic: dict.feedback.f.topics[rec.params.topic as keyof typeof dict.feedback.f.topics] ?? String(rec.params.topic) } : {}),
  }));

  return {
    type,
    lang,
    from,
    to,
    generatedAt: new Date().toISOString(),
    summary,
    records: focusOf(type, period).slice(0, RECORD_LIMIT),
    execText,
    recommendationTexts,
    strengthNames: summary.strengths.map((s) => names[s.key]),
    weaknessNames: summary.weaknesses.map((s) => names[s.key]),
  };
}
