/** Dependency-free charts (CSS bars and an SVG trend). They print cleanly and expose their values as text. */

export function HBars({
  rows,
  max,
  unit,
  empty,
}: {
  rows: { label: string; value: number | null; note?: string }[];
  max: number;
  unit: string;
  empty: string;
}) {
  if (rows.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const pctW = r.value === null ? 0 : Math.max(0, Math.min(100, (r.value / max) * 100));
        return (
          <li key={r.label}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium text-navy-900">{r.label}</span>
              <span className="whitespace-nowrap text-muted">
                {r.value === null ? "—" : <><span className="font-semibold text-navy-900" dir="ltr">{r.value.toLocaleString("en-US")}</span>{unit}</>}
                {r.note ? ` · ${r.note}` : ""}
              </span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-surface" aria-hidden>
              <div className="h-full rounded-full bg-brand-600" style={{ width: `${pctW}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Column chart of one value per period, on a fixed scale. */
export function ColumnTrend({
  points,
  max,
  label,
  empty,
  ltr = true,
}: {
  points: { label: string; value: number | null; n: number }[];
  max: number;
  label: string;
  empty: string;
  ltr?: boolean;
}) {
  if (points.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <div dir={ltr ? "ltr" : undefined}>
      <div className="flex h-44 items-end gap-2 border-b border-line" role="img" aria-label={label}>
        {points.map((p) => (
          <div key={p.label} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${p.label}: ${p.value ?? "—"} (${p.n})`}>
            <span className="mb-1 text-center text-xs font-semibold text-navy-900">{p.value === null ? "" : p.value.toFixed(1)}</span>
            <div className="rounded-t-md bg-brand-600" style={{ height: `${p.value === null ? 0 : Math.max(2, (p.value / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2 text-[11px] text-muted">
        {points.map((p) => (
          <span key={p.label} className="min-w-0 flex-1 truncate text-center">{p.label}</span>
        ))}
      </div>
    </div>
  );
}

/** Share of a total, as a stacked bar with a legend. */
export function StackBar({ parts, empty }: { parts: { label: string; value: number; color: string }[]; empty: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  if (!total) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <div>
      <div className="flex h-4 overflow-hidden rounded-full bg-surface" role="img" aria-label={parts.map((p) => `${p.label}: ${p.value}`).join(", ")}>
        {parts.filter((p) => p.value > 0).map((p) => (
          <div key={p.label} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} aria-hidden />
            <span className="text-navy-800">{p.label}</span>
            <span className="font-semibold text-navy-900" dir="ltr">{p.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
