"use client";
import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { ApplicationFormState } from "@/lib/applications/actions";
import { STATUSES } from "@/lib/applications/schema";
import { FormAlert, SubmitButton } from "@/components/auth/fields";

type T = Dictionary["applications"];
export type ApplicationDefaults = Partial<Record<"id" | "company" | "job_title" | "job_url" | "location" | "status" | "applied_on" | "follow_up_on" | "next_step" | "notes" | "resume_id" | "cover_letter_id" | "analysis_id" | "job_description_id", string | null>>;

const input = "mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-base text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

export function ApplicationForm({
  lang,
  t,
  action,
  initial,
  resumes,
  letters,
}: {
  lang: Locale;
  t: T;
  action: (prev: ApplicationFormState, fd: FormData) => Promise<ApplicationFormState>;
  initial: ApplicationDefaults;
  resumes: { id: string; title: string }[];
  letters: { id: string; title: string }[];
}) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" } as ApplicationFormState);
  const f = t.form;
  const err = (k: string) => state.fieldErrors?.[k];
  const errText = (k: string) => (err(k) ? f.errors[err(k) as keyof typeof f.errors] ?? f.errors.invalid : null);
  // After a failed submit React resets the form, so show what the user entered.
  const v = (k: keyof ApplicationDefaults) => (state.values ? state.values[k] : initial[k]) ?? "";
  return (
    <form key={state.attempt ?? 0} action={formAction} className="space-y-5 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6" noValidate>
      <input type="hidden" name="lang" value={lang} />
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="analysis_id" value={v("analysis_id")} />
      <input type="hidden" name="job_description_id" value={v("job_description_id")} />
      {state.formError && <FormAlert tone="error">{f.errors.save}</FormAlert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="company" label={f.company} max={150} value={v("company")} error={errText("company")} />
        <Field name="job_title" label={f.jobTitle} max={150} value={v("job_title")} error={errText("job_title")} />
        <label className="block text-sm font-medium text-navy-900">
          {f.status}
          <select name="status" defaultValue={v("status") || "applied"} className={`${input} border-line`}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{t.status[s]}</option>
            ))}
          </select>
        </label>
        <Field name="location" label={f.location} max={120} value={v("location")} error={errText("location")} />
        <Field name="applied_on" label={f.appliedOn} type="date" dir="ltr" value={v("applied_on")} error={errText("applied_on")} />
        <Field name="follow_up_on" label={f.followUpOn} type="date" dir="ltr" hint={f.followUpHint} value={v("follow_up_on")} error={errText("follow_up_on")} />
        <div className="sm:col-span-2">
          <Field name="job_url" label={f.jobUrl} type="url" dir="ltr" max={500} value={v("job_url")} error={errText("job_url")} />
        </div>
        <label className="block text-sm font-medium text-navy-900">
          {f.resume}
          <select name="resume_id" defaultValue={v("resume_id")} className={`${input} border-line`}>
            <option value="">{f.none}</option>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>{r.title}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-navy-900">
          {f.coverLetter}
          <select name="cover_letter_id" defaultValue={v("cover_letter_id")} className={`${input} border-line`}>
            <option value="">{f.none}</option>
            {letters.map((l) => (
              <option key={l.id} value={l.id}>{l.title}</option>
            ))}
          </select>
        </label>
        <div className="sm:col-span-2">
          <Field name="next_step" label={f.nextStep} max={200} ph={f.nextStepPh} value={v("next_step")} error={errText("next_step")} />
        </div>
        <label className="block text-sm font-medium text-navy-900 sm:col-span-2">
          {f.notes}
          <textarea name="notes" rows={4} maxLength={5000} defaultValue={v("notes")} dir="auto" className={`${input} border-line`} />
        </label>
      </div>
      <SubmitButton pending={pending}>{pending ? f.saving : f.save}</SubmitButton>
    </form>
  );
}

function Field({ name, label, value, error, type = "text", hint, dir, max, ph }: { name: string; label: string; value: string; error: string | null; type?: string; hint?: string; dir?: "ltr" | "auto"; max?: number; ph?: string }) {
  return (
    <label className="block text-sm font-medium text-navy-900">
      {label}
      <input name={name} type={type} defaultValue={value} maxLength={max} placeholder={ph} dir={dir ?? "auto"} aria-invalid={!!error} className={`${input} ${error ? "border-red-400" : "border-line"}`} />
      {error && <span className="mt-1 block text-xs font-normal text-red-700">{error}</span>}
      {hint && !error && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}
