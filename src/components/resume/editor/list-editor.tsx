"use client";
import type { ReactNode } from "react";
import { move } from "@/lib/resume/schema";
import { IconButton } from "./fields";

export type Keyed<T> = T & { _k: string };

let counter = 0;
export const newKey = () => `k${Date.now().toString(36)}${(counter++).toString(36)}`;
export const withKeys = <T,>(items: T[]): Keyed<T>[] => items.map((i) => ({ ...i, _k: newKey() }));

type Labels = { remove: string; moveUp: string; moveDown: string; confirmRemove: string };

/** Generic editor for a repeatable section: add, edit, remove, reorder. */
export function ListEditor<T>({
  items,
  onChange,
  make,
  title,
  fields,
  addLabel,
  emptyText,
  labels,
}: {
  items: Keyed<T>[];
  onChange: (next: Keyed<T>[]) => void;
  make: () => T;
  title: (item: T, index: number) => string;
  fields: (item: T, update: (patch: Partial<T>) => void) => ReactNode;
  addLabel: string;
  emptyText: string;
  labels: Labels;
}) {
  const update = (k: string, patch: Partial<T>) => onChange(items.map((i) => (i._k === k ? { ...i, ...patch } : i)));

  return (
    <div className="space-y-4">
      {items.length === 0 && (
        <p className="rounded-xl border border-dashed border-line bg-surface p-5 text-center text-sm text-muted">{emptyText}</p>
      )}
      {items.map((item, i) => (
        <fieldset key={item._k} className="rounded-xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <legend className="min-w-0 truncate font-semibold text-navy-900">
              {i + 1}. {title(item, i)}
            </legend>
            <div className="flex shrink-0 gap-1.5">
              <IconButton label={labels.moveUp} onClick={() => onChange(move(items, i, i - 1))} disabled={i === 0}>
                ↑
              </IconButton>
              <IconButton label={labels.moveDown} onClick={() => onChange(move(items, i, i + 1))} disabled={i === items.length - 1}>
                ↓
              </IconButton>
              <IconButton
                label={labels.remove}
                tone="danger"
                onClick={() => {
                  if (window.confirm(labels.confirmRemove)) onChange(items.filter((x) => x._k !== item._k));
                }}
              >
                ✕
              </IconButton>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">{fields(item, (patch) => update(item._k, patch))}</div>
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() => onChange([...items, { ...make(), _k: newKey() }])}
        className="w-full rounded-xl border-2 border-dashed border-brand-100 py-3 text-sm font-semibold text-brand-700 hover:bg-brand-50"
      >
        + {addLabel}
      </button>
    </div>
  );
}
