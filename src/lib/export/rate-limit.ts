/**
 * Small per-instance limiter so one account can't monopolise the PDF renderer.
 * (A shared limiter for all endpoints comes with the security phase.)
 */
const WINDOW_MS = 60_000;
const MAX = 10;
const hits = new Map<string, number[]>();

export function allowExport(userId: string, now = Date.now()): boolean {
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX) {
    hits.set(userId, recent);
    return false;
  }
  recent.push(now);
  hits.set(userId, recent);
  if (hits.size > 5000) hits.clear();
  return true;
}
