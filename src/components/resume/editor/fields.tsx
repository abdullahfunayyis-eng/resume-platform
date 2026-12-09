"use client";
import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";

const base =
  "block w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-base text-navy-900 placeholder:text-muted/60 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:bg-surface disabled:text-muted";

type Common = { label: string; hint?: string; invalid?: boolean; className?: string };

export function Input({
  label,
  hint,
  invalid,
  className = "",
  value,
  onValue,
  ...rest
}: Common & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: string; onValue: (v: string) => void }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-navy-900">
        {label}
      </label>
      <input
        id={id}
        dir="auto"
        value={value}
        onChange={(e) => onValue(e.target.value)}
        aria-invalid={invalid || undefined}
        aria-describedby={hint ? `${id}-h` : undefined}
        className={`${base} ${invalid ? "border-red-400" : ""}`}
        {...rest}
      />
      {hint && (
        <p id={`${id}-h`} className={`mt-1 text-xs ${invalid ? "text-red-700" : "text-muted"}`}>
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextArea({
  label,
  hint,
  className = "",
  value,
  onValue,
  rows = 4,
  ...rest
}: Common & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange"> & { value: string; onValue: (v: string) => void }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-navy-900">
        {label}
      </label>
      <textarea
        id={id}
        dir="auto"
        rows={rows}
        value={value}
        onChange={(e) => onValue(e.target.value)}
        aria-describedby={hint ? `${id}-h` : undefined}
        className={`${base} leading-relaxed`}
        {...rest}
      />
      {hint && (
        <p id={`${id}-h`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function Select<V extends string>({
  label,
  value,
  onValue,
  options,
  className = "",
}: Common & { value: V; onValue: (v: V) => void; options: { value: V; label: string }[] }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-navy-900">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onValue(e.target.value as V)} className={base}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Checkbox({ label, checked, onChecked }: { label: string; checked: boolean; onChecked: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-navy-900">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChecked(e.target.checked)}
        className="h-5 w-5 rounded border-line accent-brand-600"
      />
      {label}
    </label>
  );
}

export function IconButton({
  label,
  onClick,
  disabled,
  tone = "default",
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: "default" | "danger";
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`grid h-10 w-10 place-items-center rounded-lg border text-base disabled:opacity-30 ${
        tone === "danger" ? "border-red-200 text-red-700 hover:bg-red-50" : "border-line text-navy-800 hover:bg-surface"
      }`}
    >
      {children}
    </button>
  );
}
