"use server";
import { extractResumeText } from "@/lib/ats/extract";
import { parseResumeText } from "@/lib/import/parse";
import { resumeDocSchema } from "@/lib/resume/schema";

/** Test-only: same reading and parsing as production, no auth, nothing stored. */
export async function harnessPreviewImport(fd: FormData) {
  if (process.env.E2E_HARNESS !== "1") return { ok: false as const, error: "auth" as const };
  const file = fd.get("file");
  const ex = await extractResumeText(file instanceof File ? file : null);
  if (!ex.ok) return { ok: false as const, error: ex.error };
  return { ok: true as const, result: parseResumeText(ex.text, ex.fileType), fileName: (file as File).name.replace(/\.(pdf|docx)$/i, "") };
}
export async function harnessCreateImported(input: unknown, title: string) {
  if (process.env.E2E_HARNESS !== "1") return { ok: false as const, error: "auth" as const };
  const r = resumeDocSchema.safeParse({ ...(input as object), title });
  return r.success ? { ok: true as const, id: "00000000-0000-4000-8000-0000000000aa" } : { ok: false as const, error: "invalid" as const };
}
