"use client";
import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { AuthErrorCode } from "@/lib/auth/validation";

type AuthDict = Dictionary["auth"];

const inputCls =
  "block w-full rounded-lg border bg-white px-3.5 py-2.5 text-base text-navy-900 placeholder:text-muted/70 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

export function FieldError({ code, t }: { code?: AuthErrorCode; t: AuthDict }) {
  if (!code) return null;
  return <p className="mt-1.5 text-sm text-red-700">{t.errors[code] ?? t.errors.unknown}</p>;
}

export function TextField({
  label,
  error,
  t,
  hint,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: AuthErrorCode; t: AuthDict; hint?: string }) {
  const id = useId();
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-navy-900">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={!!error}
        aria-describedby={describedBy}
        className={`${inputCls} ${error ? "border-red-400" : "border-line"}`}
        {...props}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">{hint}</p>
      )}
      <div id={`${id}-err`}>
        <FieldError code={error} t={t} />
      </div>
    </div>
  );
}

export function PasswordField({
  label,
  error,
  t,
  hint,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: AuthErrorCode; t: AuthDict; hint?: string }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-navy-900">
        {label}
      </label>
      {/* LTR wrapper so the toggle and the input padding sit on the same side */}
      <div className="relative" dir="ltr">
        <input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className={`${inputCls} pr-20 ${error ? "border-red-400" : "border-line"}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          className="absolute inset-y-1 right-1 rounded-md px-3 text-sm font-medium text-brand-700 hover:bg-brand-50"
        >
          {visible ? t.hidePassword : t.showPassword}
        </button>
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">{hint}</p>
      )}
      <div id={`${id}-err`}>
        <FieldError code={error} t={t} />
      </div>
    </div>
  );
}

export function FormAlert({ tone, children }: { tone: "error" | "success" | "info"; children: ReactNode }) {
  const styles = {
    error: "border-red-200 bg-red-50 text-red-800",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    info: "border-brand-100 bg-brand-50 text-navy-800",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${styles}`}>
      {children}
    </div>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:cursor-wait disabled:opacity-70"
    >
      {pending && (
        <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      )}
      {children}
    </button>
  );
}
