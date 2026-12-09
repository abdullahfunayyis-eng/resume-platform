"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getResumeDoc } from "./queries";
import { resumeDocSchema } from "./schema";

const DEFAULT_TITLE = { ar: "سيرتي الذاتية", en: "My resume" } as const;
const COPY_SUFFIX = { ar: " (نسخة)", en: " (copy)" } as const;

function langOf(fd: FormData): Locale {
  const v = String(fd.get("lang") ?? "");
  return isLocale(v) ? v : defaultLocale;
}

async function logActivity(action: string, entityId: string | null) {
  try {
    const user = await getCurrentUser();
    if (!user) return;
    const supabase = await createClient();
    await supabase.from("activity_logs").insert({ user_id: user.id, action, entity_type: "resume", entity_id: entityId });
  } catch {
    // logging must never break the user's action
  }
}

/** Creates a resume (optionally from a template slug) and opens the editor. */
export async function createResume(formData: FormData) {
  const lang = langOf(formData);
  const user = await getCurrentUser();
  if (!user) redirect(`/${lang}/login?next=${encodeURIComponent(`/${lang}/resumes`)}`);

  const resumeLocale = isLocale(String(formData.get("resumeLocale"))) ? (String(formData.get("resumeLocale")) as Locale) : lang;
  const slug = String(formData.get("template") ?? "general-professional");

  const supabase = await createClient();
  const { data: tpl } = await supabase
    .from("resume_templates")
    .select("id, config")
    .eq("slug", /^[a-z0-9-]{2,60}$/.test(slug) ? slug : "general-professional")
    .maybeSingle();
  const order = (tpl?.config as { sectionOrder?: string[] } | null)?.sectionOrder;

  const { data, error } = await supabase
    .from("resumes")
    .insert({
      user_id: user.id,
      title: DEFAULT_TITLE[resumeLocale],
      locale: resumeLocale,
      template_id: tpl?.id ?? null,
      ...(order ? { section_order: order } : {}),
    })
    .select("id")
    .single();
  if (error || !data) redirect(`/${lang}/resumes?error=create`);

  // Pre-fill contact details from the account; the user can change them.
  await supabase.from("resume_personal_info").insert({
    resume_id: data.id,
    full_name: user.fullName,
    email: user.email,
  });

  await logActivity("resume.created", data.id);
  revalidatePath(`/${lang}/resumes`);
  redirect(`/${lang}/resumes/${data.id}/edit`);
}

export type SaveResult = { ok: true; savedAt: string } | { ok: false; error: "invalid" | "notFound" | "unknown" };

/** Autosave endpoint: validates and stores the whole document in one transaction. */
export async function saveResume(resumeId: string, input: unknown): Promise<SaveResult> {
  if (typeof resumeId !== "string" || !/^[0-9a-f-]{36}$/i.test(resumeId)) return { ok: false, error: "notFound" };
  const parsed = resumeDocSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_resume_document", { p_resume_id: resumeId, p_doc: parsed.data });
  if (error) return { ok: false, error: error.code === "P0002" ? "notFound" : "unknown" };
  return { ok: true, savedAt: String(data ?? new Date().toISOString()) };
}

export async function duplicateResume(formData: FormData) {
  const lang = langOf(formData);
  const id = String(formData.get("id") ?? "");
  const user = await getCurrentUser();
  if (!user) redirect(`/${lang}/login`);

  const source = await getResumeDoc(id);
  if (!source) redirect(`/${lang}/resumes?error=notFound`);

  const supabase = await createClient();
  const title = (source.doc.title + COPY_SUFFIX[lang]).slice(0, 120);
  const { data, error } = await supabase
    .from("resumes")
    .insert({ user_id: user.id, title, locale: source.doc.locale, template_id: source.doc.template_id })
    .select("id")
    .single();
  if (error || !data) redirect(`/${lang}/resumes?error=create`);

  await supabase.rpc("save_resume_document", { p_resume_id: data.id, p_doc: { ...source.doc, title } });
  await logActivity("resume.duplicated", data.id);
  revalidatePath(`/${lang}/resumes`);
  redirect(`/${lang}/resumes?done=duplicated`);
}

export async function deleteResume(formData: FormData) {
  const lang = langOf(formData);
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect(`/${lang}/resumes`);
  const supabase = await createClient();
  await supabase.from("resumes").delete().eq("id", id);
  await logActivity("resume.deleted", null);
  revalidatePath(`/${lang}/resumes`);
  redirect(`/${lang}/resumes?done=deleted`);
}
