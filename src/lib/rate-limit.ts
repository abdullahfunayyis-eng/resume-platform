/**
 * Small per-instance sliding-window limiter (one map per named bucket).
 * Good enough for a single region on Fluid Compute; a shared store comes with the security phase.
 */
const buckets = new Map<string, Map<string, number[]>>();

export function allow(bucket: string, key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  let hits = buckets.get(bucket);
  if (!hits) buckets.set(bucket, (hits = new Map()));
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return true;
}

/** Best-effort client IP for per-IP limits (Vercel sets x-forwarded-for; first entry is the client). */
export async function clientIp(): Promise<string> {
  const { headers } = await import("next/headers");
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim().slice(0, 64);
}
