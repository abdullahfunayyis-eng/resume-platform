"use server";
import { applicationSchema } from "@/lib/applications/schema";
import type { ApplicationFormState } from "@/lib/applications/actions";

const KEYS = ["company", "job_title", "job_url", "location", "status", "applied_on", "follow_up_on", "next_step", "notes", "resume_id", "cover_letter_id", "analysis_id", "job_description_id"];

/** Test-only: same validation as production, nothing stored. */
export async function harnessSaveApplication(_prev: ApplicationFormState, fd: FormData): Promise<ApplicationFormState> {
  if (process.env.E2E_HARNESS !== "1") return { status: "error", formError: "save" };
  const raw = Object.fromEntries(KEYS.map((k) => [k, String(fd.get(k) ?? "")]));
  const r = applicationSchema.safeParse(raw);
  if (r.success) return { status: "idle", values: raw, attempt: Date.now() };
  const fieldErrors: Record<string, string> = {};
  for (const i of r.error.issues) fieldErrors[String(i.path[0])] ??= i.message === "url" ? "url" : i.message === "required" ? "required" : "invalid";
  return { status: "error", fieldErrors, values: raw, attempt: Date.now() };
}
export async function harnessSetStatus(id: string, status: string) {
  void id;
  return { ok: status !== "rejected" }; // simulate a server refusal for one value
}
