"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { applicationSchema, STATUSES, type ApplicationStatus } from "./schema";

export type ApplicationFormState = { status: "idle" | "error"; fieldErrors?: Record<string, string>; formError?: "save"; values?: Record<string, string>; attempt?: number };

const langOf = (fd: FormData): Locale => {
  const v = String(fd.get("lang") ?? "");
  return isLocale(v) ? v : defaultLocale;
};
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);

/** Creates or updates an application (id present = update). RLS + restrictive policy guard ownership of every link. */
export async function saveApplication(_prev: ApplicationFormState, formData: FormData): Promise<ApplicationFormState> {
  const lang = langOf(formData);
  const user = await getCurrentUser();
  if (!user) redirect(`/${lang}/login`);
  const raw = Object.fromEntries(
    ["company", "job_title", "job_url", "location", "status", "applied_on", "follow_up_on", "next_step", "notes", "resume_id", "cover_letter_id", "analysis_id", "job_description_id"].map((k) => [k, String(formData.get(k) ?? "")]),
  );
  const parsed = applicationSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message === "url" ? "url" : issue.message === "required" ? "required" : "invalid";
    return { status: "error", fieldErrors, values: raw, attempt: Date.now() };
  }
  const values = { ...parsed.data };
  if (values.status !== "saved" && !values.applied_on) values.applied_on = new Date().toISOString().slice(0, 10);

  const supabase = await createClient();
  const id = uuid(formData.get("id"));
  const { data, error } = id
    ? await supabase.from("job_applications").update(values).eq("id", id).select("id").maybeSingle()
    : await supabase.from("job_applications").insert({ ...values, user_id: user.id }).select("id").single();
  if (error || !data) return { status: "error", formError: "save", values: raw, attempt: Date.now() };
  if (!id) await supabase.from("activity_logs").insert({ user_id: user.id, action: "application.created", entity_type: "job_application", entity_id: data.id });
  revalidatePath(`/${lang}/applications`);
  revalidatePath(`/${lang}/dashboard`);
  redirect(`/${lang}/applications?saved=1`);
}

/** Quick status change from the list. */
export async function setApplicationStatus(id: string, status: string): Promise<{ ok: boolean }> {
  if (!uuid(id) || !(STATUSES as readonly string[]).includes(status)) return { ok: false };
  const supabase = await createClient();
  const patch: { status: ApplicationStatus; applied_on?: string } = { status: status as ApplicationStatus };
  const { data: cur } = await supabase.from("job_applications").select("applied_on").eq("id", id).maybeSingle();
  if (!cur) return { ok: false };
  if (status !== "saved" && !cur.applied_on) patch.applied_on = new Date().toISOString().slice(0, 10);
  const { error } = await supabase.from("job_applications").update(patch).eq("id", id);
  revalidatePath("/[lang]/applications", "page");
  revalidatePath("/[lang]/dashboard", "page");
  return { ok: !error };
}

export async function deleteApplication(formData: FormData) {
  const lang = langOf(formData);
  const id = uuid(formData.get("id"));
  if (id) await (await createClient()).from("job_applications").delete().eq("id", id);
  revalidatePath(`/${lang}/applications`);
  redirect(`/${lang}/applications?deleted=1`);
}
