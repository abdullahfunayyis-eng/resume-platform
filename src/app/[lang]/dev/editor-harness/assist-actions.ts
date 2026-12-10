"use server";
import { resumeDocSchema } from "@/lib/resume/schema";
import { draftSummary } from "@/lib/assistant/summary";
import { rewriteBullets } from "@/lib/assistant/rewrite";
import { suggestSkills } from "@/lib/assistant/skills";

/** Test-only assistant: the real local engine, no auth, no provider. */
export async function harnessAssistSummary(input: unknown, jobText?: string) {
  if (process.env.E2E_HARNESS !== "1") return { ok: false as const, error: "auth" as const };
  const r = resumeDocSchema.safeParse(input);
  if (!r.success) return { ok: false as const, error: "invalid" as const };
  const d = draftSummary(r.data, jobText);
  return d.ok ? { ok: true as const, source: "local" as const, text: d.text, factsUsed: d.factsUsed } : { ok: false as const, error: "need_title" as const };
}
export async function harnessAssistBullets(input: unknown, text: string) {
  if (process.env.E2E_HARNESS !== "1") return { ok: false as const, error: "auth" as const };
  const r = resumeDocSchema.safeParse(input);
  if (!r.success) return { ok: false as const, error: "invalid" as const };
  const items = rewriteBullets(String(text ?? ""), r.data.locale);
  return items.length ? { ok: true as const, source: "local" as const, items } : { ok: false as const, error: "empty" as const };
}
export async function harnessAssistSkills(input: unknown) {
  if (process.env.E2E_HARNESS !== "1") return { ok: false as const, error: "auth" as const };
  const r = resumeDocSchema.safeParse(input);
  if (!r.success) return { ok: false as const, error: "invalid" as const };
  return { ok: true as const, ...suggestSkills(r.data) };
}
export async function harnessSetConsent(on: boolean) {
  void on;
  return { ok: false };
}
