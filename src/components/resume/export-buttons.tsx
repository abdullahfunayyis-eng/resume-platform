"use client";
import { useState } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";

type Format = "pdf" | "docx";

/** Download buttons. `beforeDownload` lets the editor finish saving first. */
export function ExportButtons({
  resumeId,
  resumeLocale,
  t,
  beforeDownload,
  compact = false,
}: {
  resumeId: string;
  resumeLocale: "ar" | "en";
  t: Dictionary["export"];
  beforeDownload?: () => Promise<void>;
  compact?: boolean;
}) {
  const [busy, setBusy] = useState<Format | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function download(format: Format) {
    setBusy(format);
    setError(null);
    try {
      await beforeDownload?.();
      const res = await fetch(`/api/resumes/${resumeId}/export?format=${format}`, { cache: "no-store" });
      if (!res.ok) throw new Error(res.status === 429 ? "rate" : "fail");
      const blob = await res.blob();
      const cd = res.headers.get("Content-Disposition") ?? "";
      const name = decodeURIComponent(/filename\*=UTF-8''([^;]+)/.exec(cd)?.[1] ?? `resume.${format}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (e) {
      setError(e instanceof Error && e.message === "rate" ? t.rateLimited : t.error);
    } finally {
      setBusy(null);
    }
  }

  const btn = (format: Format, label: string, primary: boolean) => (
    <button
      type="button"
      onClick={() => download(format)}
      disabled={busy !== null}
      aria-busy={busy === format}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold disabled:opacity-60 ${
        compact ? "px-3 py-2 text-sm" : "px-5 py-3 text-sm"
      } ${primary ? "bg-brand-600 text-white hover:bg-brand-700" : "border border-line bg-white text-navy-900 hover:bg-surface"}`}
    >
      {busy === format && <span aria-hidden className={`h-4 w-4 animate-spin rounded-full border-2 ${primary ? "border-white/40 border-t-white" : "border-navy-900/20 border-t-navy-900"}`} />}
      {busy === format ? t.preparing : label}
    </button>
  );

  return (
    <div>
      <div className={`flex flex-wrap gap-2 ${compact ? "" : "sm:gap-3"}`}>
        {btn("pdf", t.pdf, true)}
        {btn("docx", t.word, false)}
      </div>
      {!compact && <p className="mt-3 text-xs leading-relaxed text-muted">{resumeLocale === "ar" ? t.atsTipAr : t.atsTipEn}</p>}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
