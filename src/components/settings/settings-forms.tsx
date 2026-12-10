"use client";
import { useActionState, useState, useTransition } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { AccountState } from "@/lib/account/actions";
import { FormAlert, SubmitButton } from "@/components/auth/fields";

type T = Dictionary["settings"];
type Action = (prev: AccountState, fd: FormData) => Promise<AccountState>;
const input = "mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-base text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";
const errText = (t: T, code?: string) => (code ? t.errors[(code in t.errors ? code : "unknown") as keyof T["errors"]] : null);

function Field({ label, name, type = "text", error, hint, defaultValue, autoComplete, dir }: { label: string; name: string; type?: string; error?: string | null; hint?: string; defaultValue?: string; autoComplete?: string; dir?: "ltr" | "auto" }) {
  return (
    <label className="block text-sm font-medium text-navy-900">
      {label}
      <input name={name} type={type} defaultValue={defaultValue} autoComplete={autoComplete} dir={dir ?? "auto"} aria-invalid={!!error} className={`${input} ${error ? "border-red-400" : "border-line"}`} />
      {error ? <span className="mt-1 block text-xs font-normal text-red-700">{error}</span> : hint ? <span className="mt-1 block text-xs font-normal text-muted">{hint}</span> : null}
    </label>
  );
}

export function ProfileForm({ lang, t, action, fullName, email, locale }: { lang: Locale; t: T; action: Action; fullName: string; email: string; locale: Locale }) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" } as AccountState);
  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="lang" value={lang} />
      <Field label={t.profile.fullName} name="fullName" defaultValue={fullName} autoComplete="name" error={errText(t, state.fields?.fullName)} />
      <label className="block text-sm font-medium text-navy-900">
        {t.profile.email}
        <input value={email} readOnly dir="ltr" className={`${input} border-line bg-surface text-muted`} />
        <span className="mt-1 block text-xs font-normal text-muted">{t.profile.emailHint}</span>
      </label>
      <label className="block text-sm font-medium text-navy-900">
        {t.profile.locale}
        <select name="locale" defaultValue={locale} className={`${input} border-line`}>
          <option value="ar">العربية</option>
          <option value="en">English</option>
        </select>
      </label>
      {state.status === "success" && <FormAlert tone="success">{t.profile.saved}</FormAlert>}
      {state.error && <FormAlert tone="error">{errText(t, state.error)}</FormAlert>}
      <SubmitButton pending={pending}>{pending ? t.profile.saving : t.profile.save}</SubmitButton>
    </form>
  );
}

export function PasswordForm({ lang, t, action }: { lang: Locale; t: T; action: Action }) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" } as AccountState);
  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="lang" value={lang} />
      <Field label={t.password.current} name="currentPassword" type="password" autoComplete="current-password" dir="ltr" error={errText(t, state.fields?.currentPassword)} />
      <Field label={t.password.new} name="password" type="password" autoComplete="new-password" dir="ltr" hint={t.password.hint} error={errText(t, state.fields?.password)} />
      <Field label={t.password.confirm} name="confirmPassword" type="password" autoComplete="new-password" dir="ltr" error={errText(t, state.fields?.confirmPassword)} />
      {state.status === "success" && <FormAlert tone="success">{t.password.saved}</FormAlert>}
      {state.error && <FormAlert tone="error">{errText(t, state.error)}</FormAlert>}
      <SubmitButton pending={pending}>{t.password.save}</SubmitButton>
    </form>
  );
}

export function DeleteAccountForm({ lang, t, action }: { lang: Locale; t: T; action: Action }) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" } as AccountState);
  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="lang" value={lang} />
      <Field label={t.delete.confirm} name="confirm" autoComplete="off" error={errText(t, state.fields?.confirm)} />
      <Field label={t.delete.password} name="password" type="password" autoComplete="current-password" dir="ltr" error={errText(t, state.fields?.password)} />
      {state.error && <FormAlert tone="error">{errText(t, state.error)}</FormAlert>}
      <button type="submit" disabled={pending} className="w-full rounded-lg bg-red-700 px-5 py-3 font-semibold text-white hover:bg-red-800 disabled:opacity-60 sm:w-auto">
        {pending ? t.delete.deleting : t.delete.button}
      </button>
    </form>
  );
}

/** AI consent switch (only meaningful when the platform has a provider configured). */
export function AiConsentToggle({ t, initial, setConsent, labels }: { t: T; initial: boolean; setConsent: (on: boolean) => Promise<{ ok: boolean }>; labels: { on: string; off: string } }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm text-navy-800">{on ? t.privacy.aiConsented : t.privacy.aiNotConsented}</span>
      <button type="button" disabled={pending} onClick={() => start(async () => void ((await setConsent(!on)).ok && setOn(!on)))} className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold hover:bg-surface disabled:opacity-60">
        {on ? labels.off : labels.on}
      </button>
    </div>
  );
}
