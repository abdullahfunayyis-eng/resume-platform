"use server";
import { resumeDocSchema } from "@/lib/resume/schema";

/** Test-only save: validates like the real one, stores nothing. */
export async function harnessSave(_id: string, input: unknown) {
  if (process.env.E2E_HARNESS !== "1") return { ok: false as const, error: "unknown" };
  const r = resumeDocSchema.safeParse(input);
  if (!r.success) return { ok: false as const, error: "invalid" };
  globalThis.__lastHarnessDoc = r.data;
  return { ok: true as const, savedAt: new Date().toISOString() };
}

declare global {
  var __lastHarnessDoc: unknown;
}
