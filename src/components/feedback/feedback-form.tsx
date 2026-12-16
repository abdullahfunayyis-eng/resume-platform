"use client";
import { useActionState, useState, type ReactNode } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import { submitFeedback, type FeedbackState } from "@/lib/feedback/actions";
import { REQUIRED_RATINGS, SERVICE_RATINGS, type ServiceRating } from "@/lib/feedback/schema";
import { FormAlert, SubmitButton } from "@/components/auth/fields";

type T = Dictionary["feedback"];
type FieldKey = keyof NonNullable<Extract<FeedbackState, { status: "error" }>["fields"]>;

const inputCls =
  "block w-full rounded-lg border bg-white px-3.5 py-2.5 text-base text-navy-900 placeholder:text-muted/70 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

const today = () => new Date().toISOString().slice(0, 10);

export function FeedbackForm({ t, branchName }: { t: T; branchName: string | null }) {
  const [state, action, pending] = useActionState(submitFeedback, { status: "idle" } as FeedbackState);
  // Stable for this page load: a double submit reaches the database with the same token.
  const [clientToken] = useState(() => crypto.randomUUID());
  const [startedAt] = useState(() => Date.now());

  if (state.status === "success") {
    return (
      <FormAlert tone="success">
        <p className="text-lg font-semibold">{t.success.title}</p>
        <p className="mt-1">{t.success.body}</p>
        {state.reference ? (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-4 text-center">
            <p className="text-sm text-muted">{t.success.reference}</p>
            <p dir="ltr" className="mt-1 font-mono text-2xl font-bold tracking-wider text-navy-900">{state.reference}</p>
            <p className="mt-2 text-xs text-muted">{t.success.referenceHint}</p>
          </div>
        ) : (
          <p className="mt-3 text-sm">{t.success.noReference}</p>
        )}
        <a href="" className="mt-4 inline-block font-semibold text-brand-700 underline">{t.success.again}</a>
      </FormAlert>
    );
  }

  const values = state.status === "error" ? (state.values ?? {}) : {};
  const fieldErr = (k: FieldKey) => {
    const code = state.status === "error" ? state.fields?.[k] : undefined;
    return code ? <p className="mt-1.5 text-sm text-red-700">{t.fieldErrors[code]}</p> : null;
  };
  const invalid = (k: FieldKey) => (state.status === "error" && state.fields?.[k] ? "border-red-400" : "border-line");
  const ratingKeys: string[] = [...SERVICE_RATINGS];

  return (
    <form action={action} className="space-y-8" noValidate>
      <input type="hidden" name="startedAt" value={startedAt} />
      <input type="hidden" name="clientToken" value={clientToken} />
      {/* honeypot: hidden from people, bots tend to fill it */}
      <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>

      {branchName && (
        <p className="text-sm text-muted">{t.branch}: <span className="font-semibold text-navy-900">{branchName}</span></p>
      )}
      {state.status === "error" && <FormAlert tone="error">{t.errors[state.error]}</FormAlert>}

      <Section title={t.sections.customer}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.f.customerName} error={fieldErr("customerName")}>
            <input name="customerName" autoComplete="name" maxLength={120} defaultValue={values.customerName} className={`${inputCls} ${invalid("customerName")}`} />
          </Field>
          <Field label={t.f.customerPhone} hint={t.f.phoneHint} error={fieldErr("customerPhone")}>
            <input name="customerPhone" type="tel" dir="ltr" inputMode="tel" autoComplete="tel" maxLength={24} defaultValue={values.customerPhone} className={`${inputCls} ${invalid("customerPhone")}`} />
          </Field>
        </div>
        <Field label={t.f.customerType} error={fieldErr("customerType")}>
          <Choice name="customerType" value={values.customerType} options={[{ v: "individual", l: t.f.individual }, { v: "company", l: t.f.company }]} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.f.visitDate} error={fieldErr("visitDate")}>
            <input name="visitDate" type="date" dir="ltr" max={today()} defaultValue={values.visitDate ?? today()} className={`${inputCls} ${invalid("visitDate")}`} />
          </Field>
          <Field label={t.f.serviceType} hint={t.f.serviceTypeHint} error={fieldErr("serviceType")}>
            <input name="serviceType" maxLength={120} defaultValue={values.serviceType} className={`${inputCls} ${invalid("serviceType")}`} />
          </Field>
        </div>
      </Section>

      <Section title={t.sections.service}>
        {ratingKeys.map((k) => {
          const key = k as ServiceRating;
          const optional = !(REQUIRED_RATINGS as readonly string[]).includes(key);
          const name = `rate_${key}`;
          return (
            <Field key={key} label={`${t.f.ratings[key]}${optional ? "" : " *"}`} error={fieldErr(key as FieldKey)}>
              <Stars name={name} value={values[name]} t={t} optionalNA={optional} naLabel={t.f.naNote} invalid={state.status === "error" && !!state.fields?.[key]} />
            </Field>
          );
        })}
      </Section>

      <Section title={t.sections.prices}>
        <Field label={t.f.pricePerception} error={fieldErr("pricePerception")}>
          <Choice name="pricePerception" value={values.pricePerception} options={(Object.keys(t.f.priceLevels) as (keyof T["f"]["priceLevels"])[]).map((k) => ({ v: k, l: t.f.priceLevels[k] }))} />
        </Field>
        <Field label={t.f.priceClear} error={fieldErr("priceClear")}>
          <Choice name="priceClear" value={values.priceClear} options={yesPartlyNo(t)} />
        </Field>
        <Field label={t.f.priceFits} error={fieldErr("priceFitsQuality")}>
          <Choice name="priceFitsQuality" value={values.priceFitsQuality} options={yesPartlyNo(t)} />
        </Field>
        <Field label={t.f.suggestedPrice} error={fieldErr("suggestedPrice")}>
          <input name="suggestedPrice" type="number" min={0} max={10000000} step="0.01" dir="ltr" defaultValue={values.suggestedPrice} className={`${inputCls} ${invalid("suggestedPrice")}`} />
        </Field>
      </Section>

      <Section title={t.sections.satisfaction}>
        <Field label={`${t.f.overall} *`} error={fieldErr("overallSatisfaction")}>
          <Stars name="overallSatisfaction" value={values.overallSatisfaction} t={t} invalid={state.status === "error" && !!state.fields?.overallSatisfaction} />
        </Field>
        <Field label={t.f.recommend} error={fieldErr("recommend")}>
          <Choice name="recommend" value={values.recommend} options={(Object.keys(t.f.recommendOptions) as (keyof T["f"]["recommendOptions"])[]).map((k) => ({ v: k, l: t.f.recommendOptions[k] }))} />
        </Field>
        <Field label={t.f.likedMost} error={fieldErr("likedMost")}>
          <textarea name="likedMost" rows={3} maxLength={500} defaultValue={values.likedMost} className={`${inputCls} ${invalid("likedMost")}`} />
        </Field>
      </Section>

      <Section title={t.sections.notes}>
        <Field label={t.f.kind} error={fieldErr("kind")}>
          <Choice name="kind" value={values.kind} options={(Object.keys(t.f.kinds) as (keyof T["f"]["kinds"])[]).map((k) => ({ v: k, l: t.f.kinds[k] }))} />
        </Field>
        <Field label={t.f.topic} hint={t.f.topicHint} error={fieldErr("topic")}>
          <select name="topic" defaultValue={values.topic ?? ""} className={`${inputCls} ${invalid("topic")}`}>
            <option value="">—</option>
            {(Object.keys(t.f.topics) as (keyof T["f"]["topics"])[]).map((k) => (
              <option key={k} value={k}>{t.f.topics[k]}</option>
            ))}
          </select>
        </Field>
        <Field label={`${t.f.title} *`} error={fieldErr("title")}>
          <input name="title" maxLength={150} defaultValue={values.title} className={`${inputCls} ${invalid("title")}`} />
        </Field>
        <Field label={`${t.f.details} *`} error={fieldErr("details")}>
          <textarea name="details" rows={5} maxLength={2000} defaultValue={values.details} className={`${inputCls} ${invalid("details")}`} />
        </Field>
        <Field label={t.f.expected} error={fieldErr("expectedResolution")}>
          <textarea name="expectedResolution" rows={2} maxLength={1000} defaultValue={values.expectedResolution} className={`${inputCls} ${invalid("expectedResolution")}`} />
        </Field>
        <Field label={t.f.wantsContact} error={fieldErr("wantsContact")}>
          <Choice name="wantsContact" value={values.wantsContact ?? "no"} options={[{ v: "yes", l: t.f.yes }, { v: "no", l: t.f.no }]} />
        </Field>
      </Section>

      <p className="text-xs text-muted">{t.privacy}</p>
      <SubmitButton pending={pending}>{pending ? t.sending : t.submit}</SubmitButton>
    </form>
  );
}

function yesPartlyNo(t: T) {
  return (Object.keys(t.f.yesPartlyNo) as (keyof T["f"]["yesPartlyNo"])[]).map((k) => ({ v: k, l: t.f.yesPartlyNo[k] }));
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-5 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
      <h2 className="border-b border-line pb-3 text-lg font-bold text-navy-900">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-navy-900">{label}</p>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error}
    </div>
  );
}

/** Segmented choice (radio buttons styled as cards). Keyboard and screen-reader friendly. */
function Choice({ name, value, options }: { name: string; value?: string; options: { v: string; l: string }[] }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup">
      {options.map((o) => (
        <label key={o.v} className="cursor-pointer">
          <input type="radio" name={name} value={o.v} defaultChecked={value === o.v} className="peer sr-only" />
          <span className="inline-block rounded-lg border border-line bg-white px-3.5 py-2 text-sm text-navy-900 peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:font-semibold peer-checked:text-brand-800 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500">
            {o.l}
          </span>
        </label>
      ))}
    </div>
  );
}

/** 1–5 star rating. Without a value nothing is selected; optional items can be "not applicable". */
function Stars({ name, value, t, optionalNA, naLabel, invalid }: { name: string; value?: string; t: T; optionalNA?: boolean; naLabel?: string; invalid?: boolean }) {
  return (
    <div className={`flex flex-wrap items-center gap-2 rounded-lg p-1 ${invalid ? "ring-2 ring-red-300" : ""}`} role="radiogroup">
      {[5, 4, 3, 2, 1].map((n) => (
        <label key={n} className="cursor-pointer">
          <input type="radio" name={name} value={n} defaultChecked={value === String(n)} className="peer sr-only" />
          <span aria-label={t.f.stars.replace("{n}", String(n))} title={t.f.stars.replace("{n}", String(n))} className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-2xl text-line transition-colors peer-checked:text-amber-400 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 hover:text-amber-300">
            ★
          </span>
        </label>
      ))}
      {optionalNA && (
        <label className="ms-2 cursor-pointer text-sm text-muted">
          <input type="radio" name={name} value="" defaultChecked={value === ""} className="peer sr-only" />
          <span className="rounded-md border border-line px-2.5 py-1 peer-checked:border-navy-900 peer-checked:font-semibold peer-checked:text-navy-900">{naLabel}</span>
        </label>
      )}
    </div>
  );
}
