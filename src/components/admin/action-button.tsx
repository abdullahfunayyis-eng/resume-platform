"use client";
import { useState, useTransition } from "react";
import type { AdminActionResult } from "@/lib/admin/actions";

/** Runs one admin server action with optional confirmation, then shows the outcome. */
export function ActionButton<A extends unknown[]>({
  action,
  args,
  label,
  confirmText,
  errors,
  tone = "default",
}: {
  action: (...args: A) => Promise<AdminActionResult>;
  args: A;
  label: string;
  confirmText?: string;
  errors: Record<string, string>;
  tone?: "default" | "danger";
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-start">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (confirmText && !window.confirm(confirmText)) return;
          start(async () => {
            setError(null);
            const r = await action(...args).catch(() => ({ ok: false as const, error: "unknown" as const }));
            if (!r.ok) setError(errors[r.error] ?? errors.unknown);
          });
        }}
        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${tone === "danger" ? "border-red-200 text-red-700 hover:bg-red-50" : "border-line text-navy-900 hover:bg-surface"}`}
      >
        {pending ? "…" : label}
      </button>
      {error && <span role="alert" className="mt-1 text-xs text-red-700">{error}</span>}
    </span>
  );
}
