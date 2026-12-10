export const scoreTone = (s: number) => (s >= 75 ? "high" : s >= 50 ? "mid" : "low");
const COLORS = { high: "#0f8a5f", mid: "#b7791f", low: "#c53030" } as const;

export function ScoreBadge({ score }: { score: number }) {
  const c = COLORS[scoreTone(score)];
  return (
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-bold text-white" style={{ background: c }}>
      {score}
    </span>
  );
}

/** Circular gauge (pure SVG, no chart library). */
export function ScoreGauge({ score, label, sub }: { score: number; label: string; sub: string }) {
  const r = 52;
  const circ = 2 * Math.PI * r;
  const c = COLORS[scoreTone(score)];
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 120 120" className="h-40 w-40" role="img" aria-label={`${label}: ${score}/100`}>
        <circle cx="60" cy="60" r={r} fill="none" stroke="#e3e8ef" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={c}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${(score / 100) * circ} ${circ}`}
          transform="rotate(-90 60 60)"
        />
        <text x="60" y="62" textAnchor="middle" dominantBaseline="middle" fontSize="32" fontWeight="700" fill="#0f1f3d">{score}</text>
        <text x="60" y="86" textAnchor="middle" fontSize="10" fill="#5b6b82">{sub}</text>
      </svg>
    </div>
  );
}
