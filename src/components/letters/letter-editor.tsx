"use client";
import { useCallback, useMemo, useState } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { SaveLetterResult } from "@/lib/assistant/actions";
import { useAutosave } from "@/components/resume/editor/use-autosave";

type Value = { title: string; content: string };

export function LetterEditor({
  id,
  initial,
  locale,
  t,
  save,
  isNew,
}: {
  id: string;
  initial: Value;
  locale: "ar" | "en";
  t: Dictionary["letters"];
  save: (id: string, title: string, content: string) => Promise<SaveLetterResult>;
  isNew: boolean;
}) {
  const [value, setValue] = useState<Value>(initial);
  const [copied, setCopied] = useState(false);
  const doSave = useCallback((v: Value) => save(id, v.title, v.content), [save, id]);
  const validate = useCallback((v: Value) => v.title.trim().length > 0 && v.content.length <= 10000, []);
  const { status, flush } = useAutosave(value, doSave, { validate });
  const placeholders = useMemo(() => /\[[^\]\n]{2,40}\]/.test(value.content), [value.content]);
  const statusText = { saved: t.saved, unsaved: "", saving: t.saving, error: t.saveError, invalid: t.saveError }[status];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the user can still select the text */
    }
  };

  return (
    <div className="space-y-4" dir={locale === "ar" ? "rtl" : "ltr"}>
      {isNew && <p className="rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-navy-800">{t.newNotice}</p>}
      <label className="block text-sm font-medium text-navy-900">
        {t.editTitle}
        <input
          dir="auto"
          value={value.title}
          maxLength={150}
          onChange={(e) => setValue((v) => ({ ...v, title: e.target.value }))}
          className="mt-1.5 block w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-base"
        />
      </label>
      <label className="block text-sm font-medium text-navy-900">
        {t.content}
        <textarea
          dir="auto"
          value={value.content}
          maxLength={10000}
          rows={22}
          onChange={(e) => setValue((v) => ({ ...v, content: e.target.value }))}
          className="mt-1.5 block w-full rounded-lg border border-line bg-white px-4 py-3 text-base leading-8"
          style={{ fontFamily: '"Readex Pro", Arial, sans-serif' }}
        />
      </label>
      {placeholders && <p className="text-sm text-amber-800">⚠ {t.placeholdersLeft}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={copy} className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-surface">
          {copied ? `✓ ${t.copied}` : t.copy}
        </button>
        <a
          href={`/api/cover-letters/${id}/export`}
          onClick={() => void flush()}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          {t.download}
        </a>
        <span role="status" className="text-xs text-muted">{statusText}</span>
      </div>
    </div>
  );
}
