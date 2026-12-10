"use client";
import { useState, useTransition } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import { STATUSES, type ApplicationStatus } from "@/lib/applications/schema";

export const STATUS_STYLE: Record<ApplicationStatus, string> = {
  saved: "bg-surface text-navy-800 border-line",
  applied: "bg-brand-50 text-brand-700 border-brand-200",
  interview: "bg-amber-50 text-amber-900 border-amber-200",
  offer: "bg-green-50 text-green-800 border-green-200",
  rejected: "bg-red-50 text-red-800 border-red-200",
  withdrawn: "bg-surface text-muted border-line",
};

/** Quick status change; reverts if the server refuses. */
export function StatusSelect({ id, value, t, change }: { id: string; value: ApplicationStatus; t: Dictionary["applications"]; change: (id: string, status: string) => Promise<{ ok: boolean }> }) {
  const [status, setStatus] = useState(value);
  const [pending, start] = useTransition();
  return (
    <select
      aria-label={t.changeStatus}
      value={status}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value as ApplicationStatus;
        const prev = status;
        setStatus(next);
        start(async () => {
          const r = await change(id, next).catch(() => ({ ok: false }));
          if (!r.ok) setStatus(prev);
        });
      }}
      className={`rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_STYLE[status]} disabled:opacity-60`}
    >
      {STATUSES.map((s) => (
        <option key={s} value={s}>{t.status[s]}</option>
      ))}
    </select>
  );
}
