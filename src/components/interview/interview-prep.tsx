"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { PrepareResult } from "@/lib/interview/actions";
import type { InterviewPlan, Question, QuestionCategory } from "@/lib/interview/questions";
import { reviewAnswer, type Feedback } from "@/lib/interview/feedback";
import { FormAlert } from "@/components/auth/fields";

type T = Dictionary["interview"];
const ORDER: QuestionCategory[] = ["intro", "motivation", "requirement", "gap", "experience", "practical"];
const field = "mt-1.5 block w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-base text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

/** Practice answers stay in this browser only (never sent to the server). */
const store = {
  get(key: string) {
    try {
      return window.localStorage.getItem(key) ?? "";
    } catch {
      return "";
    }
  },
  set(key: string, v: string) {
    try {
      if (v) window.localStorage.setItem(key, v);
      else window.localStorage.removeItem(key);
    } catch {
      /* storage unavailable: answers live in memory only */
    }
  },
};

export function InterviewPrep({
  lang,
  t,
  resumes,
  initial,
  prepare,
}: {
  lang: Locale;
  t: T;
  resumes: { id: string; title: string }[];
  initial: { resumeId?: string; jobTitle?: string; company?: string; jobText?: string };
  prepare: (fd: FormData) => Promise<PrepareResult>;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ plan: InterviewPlan; resumeId: string } | null>(null);

  if (!resumes.length) {
    return (
      <div className="mt-6 rounded-2xl border border-line bg-white p-5">
        <p className="text-sm text-navy-800">{t.noResumes}</p>
        <Link href={`/${lang}/resumes`} className="mt-4 inline-block rounded-lg bg-brand-600 px-5 py-2.5 font-semibold text-white">{t.createResume}</Link>
      </div>
    );
  }

  if (!result) {
    return (
      <form
        action={(fd) =>
          start(async () => {
            setError(null);
            const r = await prepare(fd).catch(() => ({ ok: false as const, error: "unknown" as const }));
            if (r.ok) {
              setResult({ plan: r.plan, resumeId: r.resumeId });
              window.scrollTo({ top: 0 });
            } else setError(t.errors[r.error as keyof T["errors"]] ?? t.errors.unknown);
          })
        }
        className="mt-6 space-y-4 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6"
      >
        <label className="block text-sm font-medium text-navy-900">
          {t.resume}
          <select name="resumeId" defaultValue={initial.resumeId ?? resumes[0].id} className={field}>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>{r.title}</option>
            ))}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-navy-900">
            {t.jobTitle}
            <input name="jobTitle" dir="auto" maxLength={150} defaultValue={initial.jobTitle ?? ""} className={field} />
          </label>
          <label className="block text-sm font-medium text-navy-900">
            {t.company}
            <input name="company" dir="auto" maxLength={150} defaultValue={initial.company ?? ""} className={field} />
          </label>
        </div>
        <label className="block text-sm font-medium text-navy-900">
          {t.jobText}
          <textarea name="jobText" dir="auto" rows={7} maxLength={20000} defaultValue={initial.jobText ?? ""} className={field} />
          <span className="mt-1 block text-xs font-normal text-muted">{t.jobTextHint}</span>
        </label>
        {error && <FormAlert tone="error">{error}</FormAlert>}
        <button type="submit" disabled={pending} className="w-full rounded-lg bg-brand-600 px-5 py-3 font-semibold text-white hover:bg-brand-700 disabled:opacity-70 sm:w-auto">
          {pending ? t.preparing : t.prepare}
        </button>
      </form>
    );
  }

  const { plan } = result;
  const keyBase = `interview:${result.resumeId}:${plan.jobTitle}`;
  // Questions numbered in display order (category by category)
  const ordered = ORDER.flatMap((cat) => plan.questions.filter((q) => q.category === cat));
  const number = new Map(ordered.map((q, i) => [q.id, i + 1]));
  return (
    <div className="mt-6 space-y-5" dir={plan.locale === "ar" ? "rtl" : "ltr"}>
      <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-navy-900" dir="auto">{t.planFor.replace("{title}", plan.jobTitle)}{plan.company ? ` — ${plan.company}` : ""}</h2>
        {plan.matched.length > 0 && (
          <div className="mt-3">
            <p className="text-xs font-semibold text-green-800">{t.matched}</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">{plan.matched.map((m) => <li key={m} className="rounded-full bg-green-50 px-2.5 py-1 text-xs text-green-800" dir="auto">✓ {m}</li>)}</ul>
          </div>
        )}
        {plan.gaps.length > 0 && (
          <div className="mt-3">
            <p className="text-xs font-semibold text-amber-900">{t.gaps}</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">{plan.gaps.map((m) => <li key={m} className="rounded-full bg-amber-50 px-2.5 py-1 text-xs text-amber-900" dir="auto">{m}</li>)}</ul>
          </div>
        )}
        <button type="button" onClick={() => setResult(null)} className="mt-4 text-sm font-semibold text-brand-700 hover:underline">{t.another}</button>
      </section>

      <details className="rounded-2xl border border-brand-200 bg-brand-50 p-4" open>
        <summary className="cursor-pointer font-semibold text-navy-900">{t.starTitle}</summary>
        <ol className="mt-2 space-y-1 text-sm text-navy-800">
          {(["s", "t", "a", "r"] as const).map((k) => (
            <li key={k}><b className="font-mono">{k.toUpperCase()}</b> — {t.star[k]}</li>
          ))}
        </ol>
        <p className="mt-2 text-xs text-muted">{t.starHint}</p>
      </details>

      {ORDER.map((cat) => {
        const qs = plan.questions.filter((q) => q.category === cat);
        if (!qs.length) return null;
        return (
          <section key={cat}>
            <h2 className="mb-2 text-base font-bold text-navy-900">{t.categories[cat]}</h2>
            <ol className="space-y-3">
              {qs.map((q) => (
                <QuestionCard key={q.id} q={q} n={number.get(q.id) ?? 0} t={t} storageKey={`${keyBase}:${q.id}`} />
              ))}
            </ol>
          </section>
        );
      })}

      <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h2 className="font-bold text-navy-900">{t.askTitle}</h2>
        <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-navy-800">{plan.askThem.map((a) => <li key={a}>{a}</li>)}</ul>
        <p className="mt-3 text-xs text-muted">{t.printHint}</p>
      </section>
    </div>
  );
}

function QuestionCard({ q, n, t, storageKey }: { q: Question; n: number; t: T; storageKey: string }) {
  // Cards render only in the browser (after the plan is prepared), so storage can be read on first render.
  const [answer, setAnswer] = useState(() => store.get(storageKey));
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const accent = q.category === "gap" ? "border-amber-200" : "border-line";
  return (
    <li className={`rounded-xl border ${accent} bg-white p-4 shadow-sm`}>
      <p className="font-semibold leading-relaxed text-navy-900" dir="auto">
        <span className="me-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-navy-900 px-1.5 text-xs text-white">{n}</span>
        {q.text}
      </p>
      <p className="mt-2 text-xs text-muted"><b>{t.why}</b> {q.why}</p>
      {q.evidence.length > 0 && (
        <div className="mt-3 rounded-lg bg-surface p-3">
          <p className="text-xs font-semibold text-navy-800">{t.evidence}</p>
          <ul className="mt-1 space-y-1">
            {q.evidence.map((e, i) => (
              <li key={i} className="text-sm text-navy-900" dir="auto">
                «{e.text}» <span className="text-xs text-muted">({e.context})</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-semibold text-brand-700">{t.tips}{q.star ? ` · ${t.useStar}` : ""}</summary>
        <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-navy-800">{q.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
      </details>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm font-semibold text-brand-700">{t.practice}</summary>
        <p className="mt-1 text-xs text-muted">{t.practiceHint}</p>
        <textarea
          dir="auto"
          rows={6}
          value={answer}
          maxLength={4000}
          aria-label={`${t.practice}: ${q.text}`}
          onChange={(e) => {
            setAnswer(e.target.value);
            store.set(storageKey, e.target.value);
            setFeedback(null);
          }}
          className={field}
        />
        <button type="button" disabled={!answer.trim()} onClick={() => setFeedback(reviewAnswer(answer, { star: q.star, keyword: q.keyword }))} className="mt-2 rounded-lg border border-brand-200 bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-700 disabled:opacity-50">
          {t.review}
        </button>
        {feedback && (
          <div className="mt-3 rounded-lg border border-line p-3 text-sm" role="status">
            <p className="text-xs text-muted">{t.words.replace("{w}", String(feedback.words)).replace("{s}", String(feedback.seconds))}</p>
            <ul className="mt-2 space-y-1">
              {feedback.passed.map((c) => <li key={c} className="text-green-800">✓ {t.checks[c]}</li>)}
              {feedback.missing.map((c) => (
                <li key={c} className="text-amber-900">• {c === "filler" ? t.checks.filler.replace("{list}", feedback.fillers.join("، ")) : t.checks[c]}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted">{t.checksNote}</p>
          </div>
        )}
      </details>
    </li>
  );
}
