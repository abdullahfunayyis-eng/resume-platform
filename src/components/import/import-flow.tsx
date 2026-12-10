"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { CreateImportResult, PreviewResult } from "@/lib/import/actions";
import type { ImportResult } from "@/lib/import/parse";
import { formatMonth } from "@/lib/resume/labels";
import { FormAlert } from "@/components/auth/fields";

type T = Dictionary["import"];

export function ImportFlow({
  lang,
  t,
  levels,
  preview,
  create,
}: {
  lang: Locale;
  t: T;
  levels: Record<string, string>;
  preview: (fd: FormData) => Promise<PreviewResult>;
  create: (doc: unknown, title: string) => Promise<CreateImportResult>;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ImportResult | null>(null);
  const [title, setTitle] = useState("");
  const [copied, setCopied] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const err = (k: string) => t.errors[(k in t.errors ? k : "unknown") as keyof T["errors"]];

  const read = (fd: FormData) =>
    start(async () => {
      setError(null);
      const r = await preview(fd).catch(() => ({ ok: false as const, error: "unknown" as const }));
      if (r.ok) {
        setData(r.result);
        setTitle(r.fileName || r.result.doc.title);
      } else setError(err(r.error));
    });

  const confirm = () =>
    start(async () => {
      if (!data) return;
      setError(null);
      const r = await create(data.doc, title).catch(() => ({ ok: false as const, error: "unknown" as const }));
      if (r.ok) router.push(`/${lang}/resumes/${r.id}/edit?imported=1`);
      else setError(err(r.error));
    });

  if (!data) {
    return (
      <form ref={formRef} action={read} className="mt-6 space-y-4 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
        <label className="block text-sm font-medium text-navy-900">
          {t.file}
          <input
            type="file"
            name="file"
            required
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="mt-2 block w-full text-sm file:me-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:py-2.5 file:font-semibold file:text-brand-700"
          />
        </label>
        <p className="text-xs text-muted">{t.tip}</p>
        {error && <FormAlert tone="error">{error}</FormAlert>}
        <button type="submit" disabled={pending} className="w-full rounded-lg bg-brand-600 px-5 py-3 font-semibold text-white hover:bg-brand-700 disabled:opacity-70 sm:w-auto">
          {pending ? t.reading : t.read}
        </button>
      </form>
    );
  }

  const d = data.doc;
  const S = t.sections;
  const range = (s: string, e: string, cur: boolean) => (s ? `${formatMonth(s)} – ${cur ? t.current : formatMonth(e) || "…"}` : t.noDates);
  return (
    <div className="mt-6 space-y-4" dir={d.locale === "ar" ? "rtl" : "ltr"}>
      <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-navy-900">{t.reviewTitle}</h2>
        <p className="text-sm text-muted">{t.reviewHint}</p>
        <div className="mt-2">
          <Block title={S.personal} none={t.none} empty={!d.personal.full_name && !d.personal.email}>
            <p className="font-semibold">{d.personal.full_name}</p>
            {d.target_job_title && <p>{d.target_job_title}</p>}
            <p className="text-muted" dir="auto">{[d.personal.email, d.personal.phone, d.personal.city, d.personal.country, d.personal.linkedin_url].filter(Boolean).join(" · ")}</p>
          </Block>
          <Block title={S.summary} none={t.none} empty={!d.professional_summary}>
            <p className="line-clamp-4" dir="auto">{d.professional_summary}</p>
          </Block>
          <Block title={`${S.experience} (${d.experience.length})`} none={t.none} empty={!d.experience.length}>
            <ul className="space-y-2">
              {d.experience.map((e, i) => (
                <li key={i}>
                  <p className="font-semibold" dir="auto">{[e.job_title, e.company].filter(Boolean).join(" — ")}</p>
                  <p className="text-xs text-muted">{range(e.start_date, e.end_date, e.is_current)}</p>
                  {(e.responsibilities || e.achievements) && <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-xs" dir="auto">{[e.responsibilities, e.achievements].filter(Boolean).join("\n")}</p>}
                </li>
              ))}
            </ul>
          </Block>
          <Block title={`${S.education} (${d.education.length})`} none={t.none} empty={!d.education.length}>
            <ul className="space-y-1">
              {d.education.map((e, i) => (
                <li key={i} dir="auto">{[[e.degree, e.major].filter(Boolean).join(" — "), e.institution, e.graduation_year].filter(Boolean).join(" · ")}</li>
              ))}
            </ul>
          </Block>
          <Block title={`${S.skills} (${d.skills.length})`} none={t.none} empty={!d.skills.length}>
            <ul className="flex flex-wrap gap-1.5">
              {d.skills.map((s, i) => (
                <li key={i} className="rounded-full bg-surface px-2.5 py-1 text-xs" dir="auto">{s.name}</li>
              ))}
            </ul>
          </Block>
          {d.certifications.length > 0 && (
            <Block title={`${S.certifications} (${d.certifications.length})`} none={t.none} empty={false}>
              <ul className="space-y-1">{d.certifications.map((c, i) => <li key={i} dir="auto">{[c.name, c.issuer].filter(Boolean).join(" — ")}</li>)}</ul>
            </Block>
          )}
          <Block title={`${S.languages} (${d.languages.length})`} none={t.none} empty={!d.languages.length}>
            <p dir="auto">{d.languages.map((l) => `${l.language} (${levels[l.proficiency] ?? l.proficiency})`).join(d.locale === "ar" ? "، " : ", ")}</p>
          </Block>
          {d.projects.length > 0 && (
            <Block title={`${S.projects} (${d.projects.length})`} none={t.none} empty={false}>
              <ul className="space-y-1">{d.projects.map((p, i) => <li key={i} dir="auto">{p.name || p.description.slice(0, 60)}</li>)}</ul>
            </Block>
          )}
        </div>
      </div>

      {data.unplaced.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h3 className="font-semibold text-amber-900">{t.unplacedTitle} ({data.unplaced.length})</h3>
          <p className="mt-0.5 text-xs text-amber-900">{t.unplacedHint}</p>
          <pre dir="auto" className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-white p-3 font-sans text-sm text-navy-900">{data.unplaced.join("\n")}</pre>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(data.unplaced.join("\n"));
                setCopied(true);
              } catch {
                /* clipboard blocked */
              }
            }}
            className="mt-2 rounded-md border border-amber-300 bg-white px-3 py-1.5 text-sm font-semibold text-amber-900"
          >
            {copied ? `✓ ${t.copied}` : t.copy}
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
        <label className="block text-sm font-medium text-navy-900">
          {t.resumeTitle}
          <input dir="auto" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} className="mt-1.5 block w-full rounded-lg border border-line px-3.5 py-2.5" />
        </label>
        {error && <div className="mt-3"><FormAlert tone="error">{error}</FormAlert></div>}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={confirm} disabled={pending || !title.trim()} className="rounded-lg bg-brand-600 px-5 py-3 font-semibold text-white hover:bg-brand-700 disabled:opacity-70">
            {pending ? t.creating : t.create}
          </button>
          <button type="button" onClick={() => setData(null)} className="rounded-lg border border-line px-5 py-3 font-semibold text-navy-900 hover:bg-surface">
            {t.another}
          </button>
        </div>
      </div>
    </div>
  );
}

function Block({ title, children, empty, none }: { title: string; children: React.ReactNode; empty: boolean; none: string }) {
  return (
    <section className="border-t border-line py-4 first:border-t-0">
      <h3 className="text-sm font-semibold text-navy-900">{title}</h3>
      {empty ? <p className="mt-1 text-sm text-amber-800">{none}</p> : <div className="mt-2 text-sm text-navy-800">{children}</div>}
    </section>
  );
}
