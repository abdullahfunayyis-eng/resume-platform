"use client";
import Link from "next/link";
import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import {
  requestPasswordReset,
  signIn,
  signUp,
  updatePassword,
  type AuthState,
} from "@/lib/auth/actions";
import { FieldError, FormAlert, PasswordField, SubmitButton, TextField } from "./fields";

type Props = { lang: Locale; t: Dictionary["auth"] };
const initial: AuthState = { status: "idle" };

export function LoginForm({ lang, t, next, linkError }: Props & { next?: string; linkError?: boolean }) {
  const [state, action, pending] = useActionState(signIn, initial);
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="lang" value={lang} />
      {next && <input type="hidden" name="next" value={next} />}
      {linkError && state.status === "idle" && <FormAlert tone="error">{t.linkError}</FormAlert>}
      {state.error && <FormAlert tone="error">{t.errors[state.error]}</FormAlert>}
      <TextField
        t={t}
        label={t.email}
        name="email"
        type="email"
        dir="ltr"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fields?.email}
      />
      <div>
        <PasswordField
          t={t}
          label={t.password}
          name="password"
          autoComplete="current-password"
          required
          error={state.fields?.password}
        />
        <div className="mt-2 text-end">
          <Link href={`/${lang}/forgot-password`} className="text-sm font-medium text-brand-700 hover:underline">
            {t.login.forgot}
          </Link>
        </div>
      </div>
      <SubmitButton pending={pending}>{t.login.submit}</SubmitButton>
    </form>
  );
}

export function RegisterForm({ lang, t }: Props) {
  const [state, action, pending] = useActionState(signUp, initial);

  if (state.status === "success") {
    return (
      <FormAlert tone="success">
        <p className="font-semibold">{t.register.successTitle}</p>
        <p className="mt-1">{t.register.successBody}</p>
      </FormAlert>
    );
  }

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="lang" value={lang} />
      {state.error && <FormAlert tone="error">{t.errors[state.error]}</FormAlert>}
      <TextField
        t={t}
        label={t.fullName}
        name="fullName"
        autoComplete="name"
        required
        maxLength={120}
        defaultValue={state.values?.fullName}
        error={state.fields?.fullName}
      />
      <TextField
        t={t}
        label={t.email}
        name="email"
        type="email"
        dir="ltr"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fields?.email}
      />
      <PasswordField
        t={t}
        label={t.password}
        name="password"
        autoComplete="new-password"
        required
        hint={t.passwordHint}
        error={state.fields?.password}
      />
      <PasswordField
        t={t}
        label={t.confirmPassword}
        name="confirmPassword"
        autoComplete="new-password"
        required
        error={state.fields?.confirmPassword}
      />
      <div>
        <label className="flex items-start gap-3 text-sm text-navy-800">
          <input
            type="checkbox"
            name="acceptTerms"
            required
            className="mt-0.5 h-5 w-5 shrink-0 rounded border-line accent-brand-600"
          />
          <span>
            {t.acceptTermsBefore}
            <Link href={`/${lang}/terms`} target="_blank" className="font-medium text-brand-700 underline">
              {t.termsLink}
            </Link>
            {t.and}
            <Link href={`/${lang}/privacy`} target="_blank" className="font-medium text-brand-700 underline">
              {t.privacyLink}
            </Link>
          </span>
        </label>
        <FieldError code={state.fields?.acceptTerms} t={t} />
      </div>
      <SubmitButton pending={pending}>{t.register.submit}</SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm({ lang, t }: Props) {
  const [state, action, pending] = useActionState(requestPasswordReset, initial);

  if (state.status === "success") {
    return (
      <FormAlert tone="success">
        <p className="font-semibold">{t.forgot.successTitle}</p>
        <p className="mt-1">{t.forgot.successBody}</p>
      </FormAlert>
    );
  }

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="lang" value={lang} />
      {state.error && <FormAlert tone="error">{t.errors[state.error]}</FormAlert>}
      <TextField
        t={t}
        label={t.email}
        name="email"
        type="email"
        dir="ltr"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fields?.email}
      />
      <SubmitButton pending={pending}>{t.forgot.submit}</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ lang, t }: Props) {
  const [state, action, pending] = useActionState(updatePassword, initial);
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="lang" value={lang} />
      {state.error && (
        <FormAlert tone="error">
          {t.errors[state.error]}{" "}
          {state.error === "sessionExpired" && (
            <Link href={`/${lang}/forgot-password`} className="font-semibold underline">
              {t.reset.requestNew}
            </Link>
          )}
        </FormAlert>
      )}
      <PasswordField
        t={t}
        label={t.newPassword}
        name="password"
        autoComplete="new-password"
        required
        hint={t.passwordHint}
        error={state.fields?.password}
      />
      <PasswordField
        t={t}
        label={t.confirmPassword}
        name="confirmPassword"
        autoComplete="new-password"
        required
        error={state.fields?.confirmPassword}
      />
      <SubmitButton pending={pending}>{t.reset.submit}</SubmitButton>
    </form>
  );
}
