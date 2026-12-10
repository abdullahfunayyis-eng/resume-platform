"use client";
import { useState, useTransition, type ReactNode } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { AssistantStatus, BulletsResult, SkillsResult, SummaryResult } from "@/lib/assistant/actions";
import type { SkillSuggestion } from "@/lib/assistant/skills";

/** The assistant's server functions, injected so tests can stub them. */
export type AssistApi = {
  status: AssistantStatus;
  summary: (doc: unknown, jobText?: string) => Promise<SummaryResult>;
  bullets: (doc: unknown, text: string) => Promise<BulletsResult>;
  skills: (doc: unknown) => Promise<SkillsResult>;
  setConsent: (on: boolean) => Promise<{ ok: boolean }>;
};
type T = Dictionary["assistant"];
type ErrorKey = keyof T["errors"];

const Sparkle = () => (
  <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="currentColor">
    <path d="M10 1.5l1.7 4.6 4.8 1.9-4.8 1.9L10 14.5l-1.7-4.6L3.5 8l4.8-1.9L10 1.5zm6 11l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z" />
  </svg>
);

function AssistButton({ onClick, pending, disabled, children, t }: { onClick: () => void; pending: boolean; disabled?: boolean; children: ReactNode; t: T }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending || disabled}
      className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-100 disabled:opacity-60"
    >
      <Sparkle />
      {pending ? t.working : children}
    </button>
  );
}

function SourceNote({ t, source, aiRejected }: { t: T; source: "local" | "ai"; aiRejected?: "invented_facts" | "error" }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold text-brand-700">{source === "ai" ? t.sourceAi : t.sourceLocal}</p>
      {aiRejected && <p className="text-xs text-amber-800">{aiRejected === "invented_facts" ? t.aiRejected : t.aiError}</p>}
    </div>
  );
}

function ErrorText({ t, error }: { t: T; error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="mt-2 text-sm text-red-700">
      {t.errors[(error in t.errors ? error : "unknown") as ErrorKey]}
    </p>
  );
}

/** One line about how the assistant works, plus the opt-in when a provider is configured. */
export function AssistantNotice({ api, t }: { api: AssistApi; t: T }) {
  const [consent, setConsent] = useState(api.status.provider ? api.status.consent : false);
  const [pending, start] = useTransition();
  const usingAi = api.status.provider && consent;
  return (
    <div className="rounded-xl border border-brand-100 bg-brand-50/50 p-3 text-xs text-navy-800">
      <p className="flex items-start gap-1.5">
        <span className="text-brand-700">
          <Sparkle />
        </span>
        <span>{usingAi ? t.aiNote : t.localNote}</span>
      </p>
      {api.status.provider && (
        <div className="mt-2 border-t border-brand-100 pt-2">
          <p className="font-semibold">{t.consentTitle}</p>
          <p className="mt-0.5 text-muted">{t.consentText}</p>
          <button
            type="button"
            disabled={pending}
            onClick={() => start(async () => void ((await api.setConsent(!consent)).ok && setConsent(!consent)))}
            className="mt-2 rounded-md border border-line bg-white px-3 py-1.5 font-semibold hover:bg-surface"
          >
            {consent ? t.consentOff : t.consentOn}
          </button>
          {consent && <span className="ms-2 text-green-800">✓ {t.consentGiven}</span>}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ summary

export function SummaryAssist({ api, t, getDoc, current, onApply }: { api: AssistApi; t: T; getDoc: () => unknown; current: string; onApply: (text: string) => void }) {
  const [pending, start] = useTransition();
  const [showJob, setShowJob] = useState(false);
  const [job, setJob] = useState("");
  const [result, setResult] = useState<Extract<SummaryResult, { ok: true }> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = () =>
    start(async () => {
      setError(null);
      const r = await api.summary(getDoc(), job.trim() || undefined).catch(() => ({ ok: false as const, error: "unknown" as const }));
      if (r.ok) setResult(r);
      else {
        setResult(null);
        setError(r.error);
      }
    });

  return (
    <div className="space-y-2" data-testid="summary-assist">
      <div className="flex flex-wrap items-center gap-2">
        <AssistButton onClick={run} pending={pending} t={t}>
          {t.summary.button}
        </AssistButton>
        <button type="button" onClick={() => setShowJob((v) => !v)} className="text-xs font-medium text-brand-700 underline-offset-2 hover:underline" aria-expanded={showJob}>
          {t.summary.jobToggle}
        </button>
      </div>
      {showJob && (
        <textarea
          dir="auto"
          rows={4}
          value={job}
          onChange={(e) => setJob(e.target.value.slice(0, 20000))}
          placeholder={t.summary.jobPlaceholder}
          aria-label={t.summary.jobToggle}
          className="block w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
        />
      )}
      <ErrorText t={t} error={error} />
      {result && (
        <div className="rounded-xl border border-brand-200 bg-white p-4 shadow-sm" role="region" aria-label={t.summary.button}>
          <SourceNote t={t} source={result.source} aiRejected={result.aiRejected} />
          <p dir="auto" className="mt-2 whitespace-pre-line leading-7 text-navy-900">
            {result.text}
          </p>
          {result.factsUsed.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-semibold text-muted">{t.summary.factsUsed}</p>
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {result.factsUsed.map((f) => (
                  <li key={f.key} className="rounded-full bg-surface px-2.5 py-1 text-xs text-navy-800">
                    {t.summary.facts[f.key]}: <span dir="auto">{f.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {current.trim() && <p className="mt-3 text-xs text-amber-800">{t.summary.replaceWarn}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                onApply(result.text);
                setResult(null);
              }}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              {t.summary.apply}
            </button>
            <button type="button" onClick={() => setResult(null)} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-surface">
              {t.summary.dismiss}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ bullets

export function BulletsAssist({ api, t, getDoc, text, onApply }: { api: AssistApi; t: T; getDoc: () => unknown; text: string; onApply: (text: string) => void }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Extract<BulletsResult, { ok: true }> | null>(null);
  const [chosen, setChosen] = useState<boolean[]>([]);
  const [error, setError] = useState<string | null>(null);

  const run = () =>
    start(async () => {
      setError(null);
      const r = await api.bullets(getDoc(), text).catch(() => ({ ok: false as const, error: "unknown" as const }));
      if (r.ok) {
        setResult(r);
        setChosen(r.items.map((b) => b.changed));
      } else {
        setResult(null);
        setError(r.error);
      }
    });

  const apply = () => {
    if (!result) return;
    onApply(result.items.map((b, i) => (chosen[i] ? b.suggestion : b.original)).join("\n"));
    setResult(null);
  };

  return (
    <div className="space-y-2" data-testid="bullets-assist">
      <AssistButton onClick={run} pending={pending} disabled={!text.trim()} t={t}>
        {t.bullets.button}
      </AssistButton>
      <ErrorText t={t} error={error} />
      {result && (
        <div className="rounded-xl border border-brand-200 bg-white p-4 shadow-sm" role="region" aria-label={t.bullets.title}>
          <SourceNote t={t} source={result.source} aiRejected={result.aiRejected} />
          <ul className="mt-3 space-y-3">
            {result.items.map((b, i) => (
              <li key={i} className="rounded-lg border border-line p-3">
                {b.changed ? (
                  <label className="flex cursor-pointer items-start gap-2">
                    <input type="checkbox" className="mt-1 h-4 w-4 accent-brand-600" checked={!!chosen[i]} onChange={(e) => setChosen((c) => c.map((v, j) => (j === i ? e.target.checked : v)))} />
                    <span className="min-w-0 flex-1">
                      <span dir="auto" className="block text-sm text-muted line-through">
                        {b.original}
                      </span>
                      <span dir="auto" className="mt-1 block font-medium text-navy-900">
                        {b.suggestion}
                      </span>
                    </span>
                  </label>
                ) : (
                  <p dir="auto" className="text-sm text-navy-900">
                    {b.original} <span className="text-xs text-muted">— {t.bullets.noChange}</span>
                  </p>
                )}
                {b.notes.length > 0 && (
                  <ul className="mt-2 space-y-0.5">
                    {b.notes.map((n) => (
                      <li key={n} className="text-xs text-amber-800">
                        • {t.bullets.notes[n]}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={apply} disabled={!chosen.some(Boolean)} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
              {t.bullets.apply}
            </button>
            <button type="button" onClick={() => setResult(null)} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-surface">
              {t.bullets.dismiss}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ skills

export function SkillsAssist({ api, t, getDoc, onAdd }: { api: AssistApi; t: T; getDoc: () => unknown; onAdd: (skills: SkillSuggestion[]) => void }) {
  const [pending, start] = useTransition();
  const [items, setItems] = useState<SkillSuggestion[] | null>(null);
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const run = () =>
    start(async () => {
      setError(null);
      const r = await api.skills(getDoc()).catch(() => ({ ok: false as const, error: "unknown" as const }));
      if (r.ok) {
        setItems(r.fromExperience);
        setAdded(new Set());
      } else setError(r.error);
    });
  const add = (list: SkillSuggestion[]) => {
    onAdd(list);
    setAdded((s) => new Set([...s, ...list.map((x) => x.groupId)]));
  };
  const remaining = items?.filter((x) => !added.has(x.groupId)) ?? [];

  return (
    <div className="space-y-2" data-testid="skills-assist">
      <AssistButton onClick={run} pending={pending} t={t}>
        {t.skills.button}
      </AssistButton>
      <ErrorText t={t} error={error} />
      {items && (
        <div className="rounded-xl border border-brand-200 bg-white p-4 shadow-sm">
          {items.length === 0 ? (
            <p className="text-sm text-muted">{t.skills.none}</p>
          ) : (
            <>
              <p className="text-sm font-semibold text-navy-900">{t.skills.title}</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {items.map((s) => (
                  <li key={s.groupId}>
                    {added.has(s.groupId) ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-3 py-1.5 text-sm text-green-800">
                        ✓ <span dir="auto">{s.name}</span>
                      </span>
                    ) : (
                      <button type="button" onClick={() => add([s])} className="inline-flex items-center gap-1 rounded-full border border-brand-200 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-50">
                        + <span dir="auto">{s.name}</span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {remaining.length > 1 && (
                <button type="button" onClick={() => add(remaining)} className="mt-3 text-sm font-semibold text-brand-700 hover:underline">
                  {t.skills.addAll}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
