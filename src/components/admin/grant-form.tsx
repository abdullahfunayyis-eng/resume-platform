"use client";
import { useRef, useState, useTransition } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { AdminActionResult } from "@/lib/admin/actions";

export function GrantForm({ t, grant }: { t: Dictionary["adminPanel"]; grant: (fd: FormData) => Promise<AdminActionResult> }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      action={(fd) =>
        start(async () => {
          const r = await grant(fd).catch(() => ({ ok: false as const, error: "unknown" as const }));
          setMsg(r.ok ? { ok: true, text: t.admins.granted } : { ok: false, text: t.errors[r.error] });
          if (r.ok) ref.current?.reset();
        })
      }
      className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end"
    >
      <label className="text-sm font-medium text-navy-900">
        {t.admins.email}
        <input name="email" type="email" required dir="ltr" className="mt-1 block w-full rounded-lg border border-line px-3 py-2" />
      </label>
      <label className="text-sm font-medium text-navy-900">
        {t.admins.role}
        <select name="role" defaultValue="moderator" className="mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2">
          <option value="moderator">{t.badge.moderator}</option>
          <option value="admin">{t.badge.admin}</option>
          <option value="super_admin">{t.badge.super_admin}</option>
        </select>
      </label>
      <button type="submit" disabled={pending} className="rounded-lg bg-brand-600 px-5 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
        {pending ? "…" : t.admins.grant}
      </button>
      {msg && <p role="status" className={`text-sm sm:col-span-3 ${msg.ok ? "text-green-800" : "text-red-700"}`}>{msg.text}</p>}
    </form>
  );
}
