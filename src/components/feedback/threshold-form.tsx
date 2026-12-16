"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setAlertThreshold } from "@/lib/feedback/admin-actions";

/** Super-admin form for the recurring-complaint threshold. The server re-checks the role. */
export function ThresholdForm({
  initial,
  labels,
  errors,
}: {
  initial: number;
  labels: { threshold: string; hint: string; save: string; saved: string };
  errors: Record<string, string>;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const r = await setAlertThreshold(fd).catch(() => ({ ok: false as const, error: "unknown" as const }));
          if (r.ok) {
            setMsg({ ok: true, text: labels.saved });
            router.refresh();
          } else setMsg({ ok: false, text: errors[r.error] ?? errors.unknown });
        });
      }}
    >
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-navy-900">{labels.threshold}</span>
        <input
          name="threshold"
          type="number"
          min={2}
          max={50}
          step={1}
          required
          defaultValue={initial}
          dir="ltr"
          aria-describedby="threshold-hint"
          className="w-32 rounded-lg border border-line px-3 py-2 text-sm"
        />
      </label>
      <p id="threshold-hint" className="text-xs text-muted">{labels.hint}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {labels.save}
        </button>
        {msg && <span role="status" className={`text-sm ${msg.ok ? "text-emerald-800" : "text-red-700"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}
