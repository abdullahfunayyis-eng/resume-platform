"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type SaveStatus = "saved" | "unsaved" | "saving" | "error" | "invalid";
type SaveFn<T> = (value: T) => Promise<{ ok: true } | { ok: false; error: string }>;

/**
 * Debounced autosave. Saves `value` `delay` ms after the last change,
 * retries failed saves, and warns before leaving with unsaved changes.
 */
export function useAutosave<T>(value: T, save: SaveFn<T>, opts: { delay?: number; validate?: (v: T) => boolean } = {}) {
  const { delay = 1200, validate } = opts;
  const [status, setStatus] = useState<SaveStatus>("saved");
  const version = useRef(0);
  const saved = useRef(0);
  const latest = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = useRef(true);
  const inFlight = useRef(false);
  // Keep the latest callbacks in refs: a server-action prop can get a new
  // identity after every request, which must NOT count as a change.
  const saveRef = useRef(save);
  const validateRef = useRef(validate);
  useEffect(() => {
    saveRef.current = save;
    validateRef.current = validate;
  });

  const current = useRef<Promise<void> | null>(null);

  /** Saves now if needed; resolves once everything typed so far is saved (or failed). */
  const flush = useCallback(async (): Promise<void> => {
    if (timer.current) clearTimeout(timer.current);
    if (current.current) await current.current; // let an in-flight save finish first
    if (saved.current === version.current) return;

    const v = version.current;
    const doc = latest.current;
    const check = validateRef.current;
    if (check && !check(doc)) {
      setStatus("invalid");
      return;
    }
    inFlight.current = true;
    setStatus("saving");
    current.current = (async () => {
      try {
        const r = await saveRef.current(doc);
        if (!r.ok) throw new Error(r.error);
        saved.current = Math.max(saved.current, v);
        setStatus(saved.current === version.current ? "saved" : "unsaved");
      } catch (e) {
        const invalid = e instanceof Error && e.message === "invalid";
        setStatus(invalid ? "invalid" : "error");
        if (!invalid) timer.current = setTimeout(() => void flushRef.current(), 5000); // retry network/server errors
      } finally {
        inFlight.current = false;
        current.current = null;
      }
    })();
    await current.current;
  }, []);
  const flushRef = useRef(flush);

  // Only a real change of `value` schedules a save.
  useEffect(() => {
    latest.current = value;
    if (first.current) {
      first.current = false;
      return;
    }
    version.current += 1;
    setStatus("unsaved");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), delay);
  }, [value, delay]);

  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (saved.current !== version.current) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("beforeunload", onLeave);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return { status, flush };
}
