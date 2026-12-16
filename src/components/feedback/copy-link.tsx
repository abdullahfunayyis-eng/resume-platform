"use client";
import { useState } from "react";

/** Shows the public feedback link with a copy button. */
export function CopyLink({ url, copy, copied, label, hint }: { url: string; copy: string; copied: string; label: string; hint: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
      <p className="text-sm font-semibold text-navy-900">{label}</p>
      <p className="mt-0.5 text-xs text-muted">{hint}</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          dir="ltr"
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          aria-label={label}
          className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-navy-900"
        />
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setDone(true);
              setTimeout(() => setDone(false), 2000);
            } catch {
              setDone(false);
            }
          }}
          className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
          aria-live="polite"
        >
          {done ? copied : copy}
        </button>
      </div>
    </div>
  );
}
