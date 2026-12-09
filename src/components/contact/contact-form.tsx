"use client";
import { useActionState, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { sendContactMessage, type ContactState } from "@/lib/contact/actions";
import { FormAlert, SubmitButton } from "@/components/auth/fields";

const inputCls =
  "block w-full rounded-lg border bg-white px-3.5 py-2.5 text-base text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

export function ContactForm({ lang, t }: { lang: Locale; t: Dictionary["contact"] }) {
  const [state, action, pending] = useActionState(sendContactMessage, { status: "idle" } as ContactState);
  const [startedAt] = useState(() => Date.now());

  if (state.status === "success") {
    return (
      <FormAlert tone="success">
        <p className="font-semibold">{t.successTitle}</p>
        <p className="mt-1">{t.successBody}</p>
      </FormAlert>
    );
  }

  const err = (k: "name" | "email" | "subject" | "message") => {
    const code = state.fields?.[k];
    return code ? <p className="mt-1.5 text-sm text-red-700">{t.errors[code]}</p> : null;
  };
  const cls = (k: "name" | "email" | "subject" | "message") => `${inputCls} ${state.fields?.[k] ? "border-red-400" : "border-line"}`;

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="startedAt" value={startedAt} />
      {/* honeypot: hidden from people, bots tend to fill it */}
      <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {state.error && <FormAlert tone="error">{t.errors[state.error]}</FormAlert>}
      <div>
        <label htmlFor="c-name" className="mb-1.5 block text-sm font-medium text-navy-900">{t.name}</label>
        <input id="c-name" name="name" autoComplete="name" required maxLength={120} defaultValue={state.values?.name} className={cls("name")} />
        {err("name")}
      </div>
      <div>
        <label htmlFor="c-email" className="mb-1.5 block text-sm font-medium text-navy-900">{t.email}</label>
        <input id="c-email" name="email" type="email" dir="ltr" autoComplete="email" inputMode="email" required defaultValue={state.values?.email} className={cls("email")} />
        {err("email")}
      </div>
      <div>
        <label htmlFor="c-subject" className="mb-1.5 block text-sm font-medium text-navy-900">{t.subject}</label>
        <input id="c-subject" name="subject" maxLength={150} defaultValue={state.values?.subject} className={cls("subject")} />
        {err("subject")}
      </div>
      <div>
        <label htmlFor="c-message" className="mb-1.5 block text-sm font-medium text-navy-900">{t.message}</label>
        <textarea id="c-message" name="message" required rows={6} maxLength={5000} defaultValue={state.values?.message} className={cls("message")} />
        {err("message")}
      </div>
      <p className="text-xs text-muted">{t.privacyNote}</p>
      <SubmitButton pending={pending}>{t.submit}</SubmitButton>
    </form>
  );
}
