"use client";
import { useActionState, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { runAtsAnalysis, type AtsFormState } from "@/lib/ats/actions";
import { FormAlert, SubmitButton } from "@/components/auth/fields";

const input =
  "block w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-base text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

export function AtsForm({
  lang,
  t,
  resumes,
}: {
  lang: Locale;
  t: Dictionary["ats"];
  resumes: { id: string; title: string }[];
}) {
  const [state, action, pending] = useActionState(runAtsAnalysis, { status: "idle" } as AtsFormState);
  const [source, setSource] = useState<"upload" | "builder">((state.values?.source as "upload" | "builder") ?? (resumes.length ? "builder" : "upload"));
  const [jobLen, setJobLen] = useState(state.values?.jobText.length ?? 0);

  return (
    <form action={action} className="space-y-6" noValidate>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="source" value={source} />
      {state.error && <FormAlert tone="error">{t.errors[state.error]}</FormAlert>}

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-navy-900">{t.sourceLabel}</legend>
        <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
          {(["builder", "upload"] as const).map((s) => (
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
              {s === "builder" ? t.sourceBuilder : t.sourceUpload}
            </button>
          ))}
        </div>
      </fieldset>

      {source === "upload" ? (
        <div>
          <label htmlFor="ats-file" className="mb-1.5 block text-sm font-medium text-navy-900">{t.file}</label>
          <input
            id="ats-file"
            name="file"
            type="file"
            required
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="block w-full rounded-lg border border-dashed border-line bg-surface px-3 py-3 text-sm file:me-3 file:rounded-md file:border-0 file:bg-navy-900 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white"
          />
          <p className="mt-1.5 text-xs text-muted">{t.fileHint}</p>
        </div>
      ) : resumes.length ? (
        <div>
          <label htmlFor="ats-resume" className="mb-1.5 block text-sm font-medium text-navy-900">{t.chooseResume}</label>
          <select id="ats-resume" name="resumeId" defaultValue={state.values?.resumeId || resumes[0].id} className={input}>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>{r.title}</option>
            ))}
          </select>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-line bg-surface p-4 text-sm text-muted">{t.noResumes}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="ats-title" className="mb-1.5 block text-sm font-medium text-navy-900">{t.jobTitle}</label>
          <input id="ats-title" name="jobTitle" dir="auto" maxLength={150} defaultValue={state.values?.jobTitle} className={input} />
        </div>
        <div>
          <label htmlFor="ats-company" className="mb-1.5 block text-sm font-medium text-navy-900">{t.company}</label>
          <input id="ats-company" name="company" dir="auto" maxLength={150} defaultValue={state.values?.company} className={input} />
        </div>
      </div>

      <div>
        <label htmlFor="ats-job" className="mb-1.5 block text-sm font-medium text-navy-900">{t.jobText}</label>
        <textarea
          id="ats-job"
          name="jobText"
          dir="auto"
          rows={10}
          maxLength={20000}
          required
          defaultValue={state.values?.jobText}
          onChange={(e) => setJobLen(e.target.value.length)}
          className={`${input} leading-relaxed`}
        />
        <div className="mt-1.5 flex justify-between text-xs text-muted">
          <span>{t.jobTextHint}</span>
          <span dir="ltr">{jobLen.toLocaleString()} / 20,000</span>
        </div>
      </div>

      <SubmitButton pending={pending}>{pending ? t.analyzing : t.submit}</SubmitButton>
    </form>
  );
}
