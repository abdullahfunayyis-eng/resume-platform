"use client";
import { useActionState, useEffect, useState } from "react";
import type { Locale } from "@/i18n/config";
import { runPublicAtsCheck, type PublicCheckState } from "@/lib/ats/public-actions";
import { FormAlert, SubmitButton } from "@/components/auth/fields";
import { ReportView, type ReportDict } from "@/components/ats/report-view";

const input =
  "block w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-base text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

/** Visitor form + report. Everything happens in one request; nothing is saved. */
export function PublicAtsCheck({ lang, dict }: { lang: Locale; dict: ReportDict }) {
  const t = dict.ats;
  const c = dict.atsCheck;
  const [state, action, pending] = useActionState(runPublicAtsCheck, { status: "idle" } as PublicCheckState);
  const [source, setSource] = useState<"upload" | "paste">("upload");
  const [jobLen, setJobLen] = useState(0);

  useEffect(() => {
    if (state.status !== "done") return;
    const el = document.getElementById("report");
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [state.status, state.attempt]);

  const errors = { ...t.errors, ...c.errors } as Record<string, string>;
  return (
    <>
      <form key={state.attempt ?? 0} action={action} className="space-y-6" noValidate>
        <input type="hidden" name="source" value={source} />
        {state.status === "error" && state.error && <FormAlert tone="error">{errors[state.error] ?? errors.unknown}</FormAlert>}

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-navy-900">{t.sourceLabel}</legend>
          <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
            {(["upload", "paste"] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={source === s}
                onClick={() => setSource(s)}
                className={`rounded-xl border px-4 py-3 text-start text-sm font-semibold ${
                  source === s ? "border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-100" : "border-line bg-white text-navy-900 hover:bg-surface"
                }`}
              >
                {s === "upload" ? t.sourceUpload : c.sourcePaste}
              </button>
            ))}
          </div>
        </fieldset>

        {source === "upload" ? (
          <div>
            <label htmlFor="pc-file" className="mb-1.5 block text-sm font-medium text-navy-900">{t.file}</label>
            <input
              id="pc-file"
              name="file"
              type="file"
              required
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="block w-full rounded-lg border border-dashed border-line bg-surface px-3 py-3 text-sm file:me-3 file:rounded-md file:border-0 file:bg-navy-900 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white"
            />
            <p className="mt-1.5 text-xs text-muted">{t.fileHint}</p>
          </div>
        ) : (
          <div>
            <label htmlFor="pc-resume" className="mb-1.5 block text-sm font-medium text-navy-900">{c.resumeText}</label>
            <textarea id="pc-resume" name="resumeText" dir="auto" rows={10} maxLength={30000} required className={`${input} leading-relaxed`} />
            <p className="mt-1.5 text-xs text-muted">{c.resumeTextHint}</p>
          </div>
        )}

        <div>
          <label htmlFor="pc-title" className="mb-1.5 block text-sm font-medium text-navy-900">{t.jobTitle}</label>
          <input id="pc-title" name="jobTitle" dir="auto" maxLength={150} defaultValue={state.values?.jobTitle} className={input} />
        </div>

        <div>
          <label htmlFor="pc-job" className="mb-1.5 block text-sm font-medium text-navy-900">{c.jobOptional}</label>
          <textarea
            id="pc-job"
            name="jobText"
            dir="auto"
            rows={8}
            maxLength={20000}
            aria-describedby="pc-job-hint"
            defaultValue={state.values?.jobText}
            onChange={(e) => setJobLen(e.target.value.length)}
            className={`${input} leading-relaxed`}
          />
          <div className="mt-1.5 flex justify-between text-xs text-muted">
            <span id="pc-job-hint">{c.jobOptionalHint}</span>
            <span dir="ltr">{(jobLen || state.values?.jobText.length || 0).toLocaleString()} / 20,000</span>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-muted">🔒 {c.privacyNote}</p>
        <SubmitButton pending={pending}>{pending ? t.analyzing : c.submit}</SubmitButton>
      </form>

      {state.status === "done" && state.report && <ReportView lang={lang} dict={dict} r={state.report} publicMode />}
    </>
  );
}
