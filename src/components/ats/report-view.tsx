import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { AnalysisReport } from "@/lib/ats/queries";
import { fill, formatNote } from "@/lib/ats/format-note";
import type { Criterion } from "@/lib/ats/types";
import { formatDateTime } from "@/lib/format";
import { buttonClasses } from "@/components/ui/button-link";
import { ScoreGauge, scoreTone } from "@/components/ats/score";

/** The ATS report (score, breakdown, keywords, notes). Pure presentation. */
/** The dictionary parts the report needs (kept small so the public checker can ship it to the browser). */
export type ReportDict = Pick<Dictionary, "ats" | "tailor" | "applications" | "interview" | "atsCheck" | "nav">;

export function ReportView({ lang, dict, r, publicMode = false }: { lang: Locale; dict: ReportDict; r: AnalysisReport; publicMode?: boolean }) {
  const t = dict.ats;
  const sep = lang === "ar" ? "، " : ", ";
  const level = (n: unknown) => t.levels[String(n) as keyof typeof t.levels] ?? t.levels["0"];
  const yrs = (n: unknown) => (n === null || n === undefined ? t.unknown : fill(t.years, { n: String(n) }));
  const general = r.mode === "general";
  const explain = (c: Criterion): string => {
    const f = c.facts;
    const yn = (v: unknown) => (v ? t.yes : t.no);
    if (general) {
      switch (c.id) {
        case "dates":
          return f.years === null || f.years === undefined ? t.facts.datesMissing : fill(t.facts.datesFound, { years: yrs(f.years) });
        case "summary":
          return fill(t.facts.summaryGeneral, { length: f.length, statesYears: yn(f.statesYears) });
        case "contact":
          return fill(t.facts.contactGeneral, { email: yn(f.email), phone: yn(f.phone), place: yn(f.location || f.linkedin) });
        case "format":
          return f.builder ? t.facts.formatBuilder : fill(t.facts.formatGeneral, { textLength: f.textLength, garbled: f.garbled ? t.report.readBad : t.report.readOk });
        case "structure":
        case "achievements":
        case "skills_list":
          return fill(t.facts[c.id], f);
      }
    }
    switch (c.id) {
      case "skills":
        return f.fallback ? t.facts.skillsFallback : fill(t.facts.skills, f);
      case "experience":
        return fill(t.facts.experience, { ...f, requiredYears: f.requiredYears === null ? t.notSpecified : yrs(f.requiredYears), resumeYears: yrs(f.resumeYears) });
      case "education":
        return fill(t.facts.education, { requiredLevel: level(f.requiredLevel), resumeLevel: level(f.resumeLevel) });
      case "contact":
        return fill(t.facts.contact, { email: f.email ? t.yes : t.no, phone: f.phone ? t.yes : t.no, place: f.location || f.linkedin ? t.yes : t.no });
      case "format":
        return f.builder ? t.facts.formatBuilder : fill(t.facts.formatUpload, f);
      case "keywords":
      case "summary":
        return fill(t.facts[c.id], f);
      default:
        return "";
    }
  };
  const notes = (list: typeof r.strengths) =>
    list
      .map((n) => formatNote(n.code === "standard_headings" || n.code === "missing_sections" ? { ...n, params: { missing: ((n.params?.missing as string[]) ?? []).map((k) => t.sections[k as keyof typeof t.sections] ?? k) } } : n, t.notes, sep))
      .filter(Boolean) as string[];
  const levelLabel = (general
    ? { high: t.report.levelHighGeneral, mid: t.report.levelMidGeneral, low: t.report.levelLowGeneral }
    : { high: t.report.levelHigh, mid: t.report.levelMid, low: t.report.levelLow })[scoreTone(r.score)];
  const title = general ? t.report.titleGeneral : t.report.title;
  const scoreLabel = general ? t.report.scoreGeneral : t.report.score;
  const found = r.keywords.filter((k) => k.found);
  const missing = r.keywords.filter((k) => !k.found);

  return (
    <Wrapper publicMode={publicMode}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {publicMode ? (
            <h2 id="report" tabIndex={-1} className="text-2xl font-bold text-navy-900 outline-none sm:text-3xl">{title}</h2>
          ) : (
            <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{title}</h1>
          )}
          <div className="flex flex-wrap gap-2">
            {r.resume_id && (
              <Link href={`/${lang}/resumes/${r.resume_id}/edit`} className={buttonClasses("secondary")}>{t.report.editResume}</Link>
            )}
            {publicMode ? (
              <a href={`/${lang}/ats-check`} className={buttonClasses("secondary")}>{dict.atsCheck.again}</a>
            ) : (
              <Link href={`/${lang}/ats`} className={buttonClasses("primary")}>{t.report.newAnalysis}</Link>
            )}
          </div>
        </div>
        {publicMode && (
          <section className="mt-4 flex flex-col gap-3 rounded-2xl bg-navy-900 p-5 text-white sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">{dict.atsCheck.saveTitle}</p>
              <p className="mt-1 text-sm text-white/80">{dict.atsCheck.saveBody}</p>
            </div>
            <Link href={`/${lang}/register`} className={`${buttonClasses("primary")} shrink-0`}>{dict.nav.register}</Link>
          </section>
        )}

        <section className="mt-6 grid items-center gap-6 rounded-2xl border border-line bg-white p-6 shadow-sm sm:grid-cols-[auto_1fr]">
          <ScoreGauge score={r.score} label={scoreLabel} sub={t.report.of100} />
          <div>
            <p className="text-sm text-muted">{scoreLabel}</p>
            <p className="mt-1 text-2xl font-bold text-navy-900">{levelLabel}</p>
            <dl className="mt-3 grid gap-1 text-sm text-navy-800">
              {(r.job_title || r.company) && (
                <div className="flex gap-2"><dt className="text-muted">{t.report.job}:</dt><dd dir="auto">{[r.job_title, r.company].filter(Boolean).join(" — ")}</dd></div>
              )}
              <div className="flex gap-2"><dt className="text-muted">{t.report.source}:</dt><dd dir="auto">{r.file_name ?? (publicMode ? dict.atsCheck.pasted : t.sourceBuilder)}</dd></div>
              <div className="flex gap-2"><dt className="text-muted">{t.report.date}:</dt><dd>{formatDateTime(r.created_at, lang)}</dd></div>
            </dl>
          </div>
        </section>

        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">{general ? t.report.generalNote : t.report.disclaimer}</p>

        <section className="mt-8">
          <h2 className="text-xl font-bold text-navy-900">{t.report.breakdown}</h2>
          <ul className="mt-4 space-y-3">
            {r.criteria.map((c) => {
              const pct = c.max ? Math.round((c.score / c.max) * 100) : 0;
              const tone = scoreTone(pct);
              return (
                <li key={c.id} className="rounded-xl border border-line bg-white p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-semibold text-navy-900">{t.criteria[c.id]}</h3>
                    <span className="shrink-0 text-sm font-semibold text-navy-900" dir="ltr">{c.score} / {c.max}</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface" aria-hidden>
                    <div className={`h-full rounded-full ${tone === "high" ? "bg-emerald-600" : tone === "mid" ? "bg-amber-500" : "bg-red-600"}`} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{explain(c)}</p>
                </li>
              );
            })}
          </ul>
        </section>

        {!general && (
        <section className="mt-8">
          <h2 className="text-xl font-bold text-navy-900">{t.report.keywords}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
              <h3 className="text-sm font-semibold text-emerald-900">{t.report.found} ({found.length})</h3>
              {found.length ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {found.map((k) => <li key={k.keyword} dir="auto" className="rounded-full bg-white px-3 py-1 text-sm text-emerald-900 ring-1 ring-emerald-200">✓ {k.keyword}</li>)}
                </ul>
              ) : <p className="mt-2 text-sm text-muted">{t.report.none}</p>}
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50/60 p-4">
              <h3 className="text-sm font-semibold text-red-900">{t.report.missing} ({missing.length})</h3>
              {missing.length ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {missing.map((k) => <li key={k.keyword} dir="auto" className="rounded-full bg-white px-3 py-1 text-sm text-red-900 ring-1 ring-red-200">✗ {k.keyword}</li>)}
                </ul>
              ) : <p className="mt-2 text-sm text-muted">{t.report.none}</p>}
            </div>
          </div>
          <p className="mt-3 text-xs text-muted">{t.report.honestNote}</p>
        </section>
        )}

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <NoteList title={t.report.strengths} items={notes(r.strengths)} empty={t.report.none} tone="good" />
          <NoteList title={t.report.weaknesses} items={notes(r.weaknesses)} empty={t.report.none} tone="bad" />
        </div>
        <section className="mt-4 rounded-2xl border border-brand-100 bg-brand-50 p-5">
          <h2 className="font-semibold text-navy-900">{t.report.recommendations}</h2>
          {notes(r.recommendations).length ? (
            <ol className="mt-3 list-decimal space-y-2 ps-5 text-sm leading-relaxed text-navy-800">
              {notes(r.recommendations).map((n, i) => <li key={i}>{n}</li>)}
            </ol>
          ) : <p className="mt-2 text-sm text-muted">{t.report.none}</p>}
        </section>
        {r.job_description_id && (
          <section className="mt-4 flex flex-col gap-2 rounded-2xl border border-line bg-white p-5 shadow-sm sm:flex-row">
            <Link href={`/${lang}/ats/${r.id}/tailor${r.resume_id ? `?resume=${r.resume_id}` : ""}`} className={buttonClasses("primary")}>
              {dict.tailor.cta}
            </Link>
            <Link href={`/${lang}/cover-letters/new?job=${r.job_description_id}${r.resume_id ? `&resume=${r.resume_id}` : ""}`} className={buttonClasses("secondary")}>
              {dict.tailor.letterCta}
            </Link>
            <Link href={`/${lang}/applications/new?analysis=${r.id}`} className={buttonClasses("secondary")}>
              + {dict.applications.fromReport}
            </Link>
            <Link href={`/${lang}/interview?analysis=${r.id}`} className={buttonClasses("secondary")}>
              🎤 {dict.interview.cta}
            </Link>
          </section>
        )}
        <p className="mt-6 text-xs text-muted">{t.report.engine}: <span dir="ltr">{r.engine_version}</span></p>
    </Wrapper>
  );
}

/** Own page: a <main>. Inside the public checker page (which already has one): a plain section. */
function Wrapper({ publicMode, children }: { publicMode: boolean; children: React.ReactNode }) {
  return publicMode ? (
    <section aria-labelledby="report" className="mx-auto w-full max-w-5xl py-8">{children}</section>
  ) : (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
  );
}

function NoteList({ title, items, empty, tone }: { title: string; items: string[]; empty: string; tone: "good" | "bad" }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <h2 className="font-semibold text-navy-900">{title}</h2>
      {items.length ? (
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-navy-800">
          {items.map((n, i) => (
            <li key={i} className="flex gap-2"><span aria-hidden className={tone === "good" ? "text-emerald-600" : "text-red-600"}>{tone === "good" ? "✓" : "!"}</span>{n}</li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm text-muted">{empty}</p>}
    </section>
  );
}
