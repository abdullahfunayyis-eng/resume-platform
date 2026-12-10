"use server";

import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { extractResumeText, type ExtractError } from "@/lib/ats/extract";
import { resumeDocSchema } from "@/lib/resume/schema";
import { allow } from "@/lib/rate-limit";
import { parseResumeText, type ImportResult } from "./parse";

export type PreviewResult = { ok: true; result: ImportResult; fileName: string } | { ok: false; error: ExtractError | "rate_limited" | "auth" };

/** Reads an uploaded resume in memory and returns a structured draft. Nothing is stored. */
export async function previewImport(formData: FormData): Promise<PreviewResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  if (!allow("import", user.id, 20, 3_600_000)) return { ok: false, error: "rate_limited" };
  const file = formData.get("file");
  const extracted = await extractResumeText(file instanceof File ? file : null);
  if (!extracted.ok) return { ok: false, error: extracted.error };
  const result = parseResumeText(extracted.text, extracted.fileType);
  const fileName = (file as File).name.replace(/\.(pdf|docx)$/i, "").slice(0, 100);
  // count only (never the content), for usage statistics
  const supabase = await createClient();
  await supabase.from("activity_logs").insert({ user_id: user.id, action: `resume.import.preview.${extracted.fileType}`, entity_type: "resume" }).then(() => undefined, () => undefined);
  return { ok: true, result, fileName };
}

export type CreateImportResult = { ok: true; id: string } | { ok: false; error: "invalid" | "auth" | "unknown" };

/** Creates the resume from the reviewed draft (re-validated here; the client is never trusted). */
export async function createImportedResume(input: unknown, title: unknown): Promise<CreateImportResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  const name = typeof title === "string" && title.trim() ? title.trim().slice(0, 120) : null;
  const parsed = resumeDocSchema.safeParse({ ...(input as object), ...(name ? { title: name } : {}) });
  if (!parsed.success) return { ok: false, error: "invalid" };
  const doc = parsed.data;

  const supabase = await createClient();
  const { data: tpl } = await supabase.from("resume_templates").select("id").eq("slug", "general-professional").maybeSingle();
  const { data, error } = await supabase
    .from("resumes")
    .insert({ user_id: user.id, title: doc.title, locale: doc.locale, template_id: tpl?.id ?? null })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "unknown" };
  const { error: saveError } = await supabase.rpc("save_resume_document", { p_resume_id: data.id, p_doc: { ...doc, template_id: tpl?.id ?? null } });
  if (saveError) {
    await supabase.from("resumes").delete().eq("id", data.id);
    return { ok: false, error: "unknown" };
  }
  await supabase.from("activity_logs").insert({ user_id: user.id, action: "resume.imported", entity_type: "resume", entity_id: data.id }).then(() => undefined, () => undefined);
  return { ok: true, id: data.id };
}
