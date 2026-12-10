"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { resumeDocToInput } from "@/lib/ats/from-doc";
import { getResumeDoc } from "@/lib/resume/queries";
import { resumeDocSchema, type ResumeDoc } from "@/lib/resume/schema";
import { allow } from "@/lib/rate-limit";
import { aiBullets, aiCoverLetter, aiSummary, aiTranslate } from "./ai";
import { draftCoverLetter } from "./cover-letter";
import { rewriteBullets, type BulletSuggestion } from "./rewrite";
import { suggestSkills, type SkillSuggestions } from "./skills";
import { draftSummary, type FactKey } from "./summary";
import { applyPlan, tailorPlan } from "./tailor";
import { providerInfo } from "./provider";

/** Who answered: the free local engine, or the external provider (only with consent). */
export type AssistSource = "local" | "ai";
type Fail = { ok: false; error: "auth" | "invalid" | "rate_limited" | "need_title" | "empty" };
/** Set when the provider answered but the answer was rejected and we fell back to the local engine. */
type Fallback = { aiRejected?: "invented_facts" | "error" };

const LOCAL_LIMIT = 120; // per 10 minutes, per user
const AI_LIMIT = 40; // per day, per user

async function context() {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  return { user, supabase };
}

async function aiAllowed(ctx: NonNullable<Awaited<ReturnType<typeof context>>>): Promise<boolean> {
  if (!providerInfo().enabled) return false;
  const { data } = await ctx.supabase.from("user_settings").select("ai_processing_consent").eq("user_id", ctx.user.id).maybeSingle();
  if (!data?.ai_processing_consent) return false;
  return allow("assistant-ai", ctx.user.id, AI_LIMIT, 86_400_000);
}

function parseDoc(input: unknown): ResumeDoc | null {
  const r = resumeDocSchema.safeParse(input);
  return r.success ? r.data : null;
}
const clip = (s: unknown, max: number) => (typeof s === "string" ? s.slice(0, max) : "");

// ---------------------------------------------------------------- status & consent

export type AssistantStatus = { provider: false } | { provider: true; consent: boolean };

export async function getAssistantStatus(): Promise<AssistantStatus> {
  if (!providerInfo().enabled) return { provider: false };
  const ctx = await context();
  if (!ctx) return { provider: true, consent: false };
  const { data } = await ctx.supabase.from("user_settings").select("ai_processing_consent").eq("user_id", ctx.user.id).maybeSingle();
  return { provider: true, consent: !!data?.ai_processing_consent };
}

/** Explicit opt-in / opt-out for sending resume text to the external provider. */
export async function setAiConsent(on: boolean): Promise<{ ok: boolean }> {
  const ctx = await context();
  if (!ctx) return { ok: false };
  const { error } = await ctx.supabase
    .from("user_settings")
    .update({ ai_processing_consent: !!on, ai_consent_at: on ? new Date().toISOString() : null })
    .eq("user_id", ctx.user.id);
  await ctx.supabase.from("activity_logs").insert({ user_id: ctx.user.id, action: on ? "ai.consent.granted" : "ai.consent.revoked", entity_type: "user" });
  return { ok: !error };
}

// ---------------------------------------------------------------- editor helpers

export type SummaryResult = ({ ok: true; source: AssistSource; text: string; factsUsed: { key: FactKey; value: string }[] } & Fallback) | Fail;

export async function assistSummary(input: unknown, jobText?: string): Promise<SummaryResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "auth" };
  const doc = parseDoc(input);
  if (!doc) return { ok: false, error: "invalid" };
  if (!allow("assistant", ctx.user.id, LOCAL_LIMIT, 600_000)) return { ok: false, error: "rate_limited" };
  const job = clip(jobText, 20000);
  const local = draftSummary(doc, job);
  if (!local.ok) return { ok: false, error: "need_title" };

  let aiRejected: Fallback["aiRejected"];
  if (await aiAllowed(ctx)) {
    const r = await aiSummary({ supabase: ctx.supabase, userId: ctx.user.id }, doc.locale, resumeDocToInput(doc).text, job);
    if (r.ok) return { ok: true, source: "ai", text: r.value, factsUsed: [] };
    aiRejected = r.reason === "invented_facts" ? "invented_facts" : "error";
  }
  return { ok: true, source: "local", text: local.text, factsUsed: local.factsUsed, aiRejected };
}

export type BulletsResult = ({ ok: true; source: AssistSource; items: BulletSuggestion[] } & Fallback) | Fail;

export async function assistBullets(input: unknown, text: unknown): Promise<BulletsResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "auth" };
  const doc = parseDoc(input);
  if (!doc) return { ok: false, error: "invalid" };
  if (!allow("assistant", ctx.user.id, LOCAL_LIMIT, 600_000)) return { ok: false, error: "rate_limited" };
  const local = rewriteBullets(clip(text, 5000), doc.locale).slice(0, 25);
  if (!local.length) return { ok: false, error: "empty" };

  let aiRejected: Fallback["aiRejected"];
  if (await aiAllowed(ctx)) {
    const r = await aiBullets({ supabase: ctx.supabase, userId: ctx.user.id }, doc.locale, resumeDocToInput(doc).text, local.map((b) => b.original));
    if (r.ok)
      return {
        ok: true,
        source: "ai",
        items: local.map((b, i) => ({ ...b, suggestion: r.value[i] || b.suggestion, changed: (r.value[i] || b.suggestion) !== b.original })),
      };
    aiRejected = r.reason === "invented_facts" ? "invented_facts" : "error";
  }
  return { ok: true, source: "local", items: local, aiRejected };
}

export type SkillsResult = ({ ok: true } & SkillSuggestions) | Fail;

export async function assistSkills(input: unknown, jobText?: string): Promise<SkillsResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "auth" };
  const doc = parseDoc(input);
  if (!doc) return { ok: false, error: "invalid" };
  if (!allow("assistant", ctx.user.id, LOCAL_LIMIT, 600_000)) return { ok: false, error: "rate_limited" };
  return { ok: true, ...suggestSkills(doc, clip(jobText, 20000)) };
}

// ---------------------------------------------------------------- cover letters

function langOf(fd: FormData): Locale {
  const v = String(fd.get("lang") ?? "");
  return isLocale(v) ? v : defaultLocale;
}
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);

/** Generates a draft letter from a resume (+ optional job) and opens it for editing. */
export async function createCoverLetter(formData: FormData) {
  const lang = langOf(formData);
  const ctx = await context();
  if (!ctx) redirect(`/${lang}/login?next=${encodeURIComponent(`/${lang}/cover-letters/new`)}`);
  const resumeId = uuid(formData.get("resumeId"));
  const source = resumeId ? await getResumeDoc(resumeId) : null;
  if (!source) redirect(`/${lang}/cover-letters/new?error=resume`);
  if (!allow("assistant", ctx.user.id, LOCAL_LIMIT, 600_000)) redirect(`/${lang}/cover-letters/new?error=rate`);

  const company = String(formData.get("company") ?? "").trim().slice(0, 150);
  const jobTitle = String(formData.get("jobTitle") ?? "").trim().slice(0, 150);
  const jobText = String(formData.get("jobText") ?? "").trim().slice(0, 20000);
  const locale = isLocale(String(formData.get("letterLocale"))) ? (String(formData.get("letterLocale")) as Locale) : source.doc.locale;
  const doc = source.doc;

  let content = draftCoverLetter(doc, { company, jobTitle, jobText, locale });
  let via: AssistSource = "local";
  // The provider writes only in the resume's own language (it must not translate facts unseen).
  if (locale === doc.locale && (await aiAllowed(ctx))) {
    const r = await aiCoverLetter({ supabase: ctx.supabase, userId: ctx.user.id }, locale, resumeDocToInput(doc).text, { company, title: jobTitle, text: jobText });
    if (r.ok) {
      content = r.value;
      via = "ai";
    }
  }

  let jobDescriptionId: string | null = null;
  if (jobText.length >= 20) {
    const { data: jd } = await ctx.supabase
      .from("job_descriptions")
      .insert({ user_id: ctx.user.id, title: jobTitle || null, company: company || null, content: jobText, locale })
      .select("id")
      .single();
    jobDescriptionId = jd?.id ?? null;
  }
  const title = ([jobTitle, company].filter(Boolean).join(" — ") || (lang === "ar" ? "خطاب تقديم" : "Cover letter")).slice(0, 150);
  const { data, error } = await ctx.supabase
    .from("cover_letters")
    .insert({ user_id: ctx.user.id, resume_id: resumeId, job_description_id: jobDescriptionId, title, content: content.slice(0, 10000), locale })
    .select("id")
    .single();
  if (error || !data) redirect(`/${lang}/cover-letters/new?error=save`);
  await ctx.supabase.from("activity_logs").insert({ user_id: ctx.user.id, action: `cover_letter.created.${via}`, entity_type: "cover_letter", entity_id: data.id });
  revalidatePath(`/${lang}/cover-letters`);
  redirect(`/${lang}/cover-letters/${data.id}?new=1`);
}

export type SaveLetterResult = { ok: true; savedAt: string } | { ok: false; error: "invalid" | "notFound" };

export async function saveCoverLetter(id: string, title: string, content: string): Promise<SaveLetterResult> {
  if (!uuid(id) || typeof title !== "string" || typeof content !== "string") return { ok: false, error: "invalid" };
  const t = title.trim().slice(0, 150);
  if (!t || content.length > 10000) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("cover_letters").update({ title: t, content, updated_at: new Date().toISOString() }).eq("id", id).select("updated_at").maybeSingle();
  if (error || !data) return { ok: false, error: "notFound" };
  return { ok: true, savedAt: data.updated_at };
}

export async function deleteCoverLetter(formData: FormData) {
  const lang = langOf(formData);
  const id = uuid(formData.get("id"));
  if (id) {
    const supabase = await createClient();
    await supabase.from("cover_letters").delete().eq("id", id);
  }
  revalidatePath(`/${lang}/cover-letters`);
  redirect(`/${lang}/cover-letters?done=deleted`);
}

// ---------------------------------------------------------------- tailoring

/**
 * Applies the ticked proposals. The plan is rebuilt on the server from the
 * stored resume and job ad, so the client can only choose among real proposals.
 */
export async function applyTailoring(formData: FormData) {
  const lang = langOf(formData);
  const ctx = await context();
  if (!ctx) redirect(`/${lang}/login`);
  const resumeId = uuid(formData.get("resumeId"));
  const jobId = uuid(formData.get("jobId"));
  const analysisId = uuid(formData.get("analysisId"));
  const back = `/${lang}/ats/${analysisId ?? ""}`;
  if (!resumeId || !jobId) redirect(back);
  const [source, { data: jd }] = await Promise.all([
    getResumeDoc(resumeId),
    ctx.supabase.from("job_descriptions").select("content, title").eq("id", jobId).maybeSingle(),
  ]);
  if (!source || !jd) redirect(back);

  const plan = tailorPlan(source.doc, jd.content, jd.title ?? undefined);
  const selected = new Set(formData.getAll("p").map(String));
  if (!selected.size) redirect(`/${lang}/ats/${analysisId}/tailor?resume=${resumeId}&error=none`);
  const next = applyPlan(source.doc, plan, selected);
  const after = tailorPlan(next, jd.content, jd.title ?? undefined).scoreBefore;

  let targetId = resumeId;
  if (formData.get("asCopy") === "1") {
    const suffix = lang === "ar" ? " (مخصّصة)" : " (tailored)";
    const title = (source.doc.title + suffix).slice(0, 120);
    const { data, error } = await ctx.supabase
      .from("resumes")
      .insert({ user_id: ctx.user.id, title, locale: source.doc.locale, template_id: source.doc.template_id })
      .select("id")
      .single();
    if (error || !data) redirect(`${back}?error=save`);
    targetId = data.id;
    next.title = title;
  }
  const { error } = await ctx.supabase.rpc("save_resume_document", { p_resume_id: targetId, p_doc: next });
  if (error) redirect(`${back}?error=save`);
  await ctx.supabase.from("activity_logs").insert({ user_id: ctx.user.id, action: "resume.tailored", entity_type: "resume", entity_id: targetId });
  revalidatePath(`/${lang}/resumes`);
  redirect(`/${lang}/resumes/${targetId}/edit?tailored=${plan.scoreBefore}-${after}`);
}

// ---------------------------------------------------------------- translation (provider only)

export type TranslateState = { status: "idle" | "error"; error?: "unavailable" | "consent" | "failed" | "invented_facts" | "rate_limited" };

/**
 * Creates a translated copy of a resume. Free-text translation needs the AI
 * provider; without it we say so plainly instead of producing a poor copy.
 */
export async function translateResume(_prev: TranslateState, formData: FormData): Promise<TranslateState> {
  const lang = langOf(formData);
  const ctx = await context();
  if (!ctx) redirect(`/${lang}/login`);
  if (!providerInfo().enabled) return { status: "error", error: "unavailable" };
  const status = await getAssistantStatus();
  if (!status.provider || !status.consent) return { status: "error", error: "consent" };
  if (!allow("assistant-ai", ctx.user.id, AI_LIMIT, 86_400_000)) return { status: "error", error: "rate_limited" };
  const id = uuid(formData.get("id"));
  const source = id ? await getResumeDoc(id) : null;
  if (!source) return { status: "error", error: "failed" };
  const doc = source.doc;
  const target: Locale = doc.locale === "ar" ? "en" : "ar";

  // Collect every free-text field in a fixed order, translate, then put back.
  const slots: { get: () => string; set: (v: string) => void }[] = [];
  const next: ResumeDoc = structuredClone(doc);
  const slot = <T extends object, K extends keyof T>(o: T, k: K) => slots.push({ get: () => String(o[k] ?? ""), set: (v) => ((o[k] as unknown as string) = v) });
  slot(next, "target_job_title");
  slot(next, "professional_summary");
  slot(next, "career_field");
  slot(next.personal, "full_name");
  slot(next.personal, "city");
  slot(next.personal, "country");
  for (const e of next.experience) (["company", "job_title", "location", "responsibilities", "achievements"] as const).forEach((k) => slot(e, k));
  for (const e of next.education) (["institution", "major", "degree", "details"] as const).forEach((k) => slot(e, k));
  for (const s of next.skills) slot(s, "name");
  for (const c of next.certifications) (["name", "issuer"] as const).forEach((k) => slot(c, k));
  for (const l of next.languages) slot(l, "language");
  for (const p of next.projects) (["name", "role", "description"] as const).forEach((k) => slot(p, k));

  const items = slots.map((s) => s.get());
  const r = await aiTranslate({ supabase: ctx.supabase, userId: ctx.user.id }, target, items);
  if (!r.ok) return { status: "error", error: r.reason === "invented_facts" ? "invented_facts" : "failed" };
  r.value.forEach((v, i) => slots[i].set(items[i] ? v : ""));
  next.locale = target;
  next.title = (doc.title + (target === "en" ? " (English)" : " (عربي)")).slice(0, 120);
  const parsed = resumeDocSchema.safeParse(next);
  if (!parsed.success) return { status: "error", error: "failed" };

  const { data, error } = await ctx.supabase
    .from("resumes")
    .insert({ user_id: ctx.user.id, title: parsed.data.title, locale: target, template_id: doc.template_id })
    .select("id")
    .single();
  if (error || !data) return { status: "error", error: "failed" };
  await ctx.supabase.rpc("save_resume_document", { p_resume_id: data.id, p_doc: parsed.data });
  await ctx.supabase.from("activity_logs").insert({ user_id: ctx.user.id, action: "resume.translated", entity_type: "resume", entity_id: data.id });
  revalidatePath(`/${lang}/resumes`);
  redirect(`/${lang}/resumes/${data.id}/edit?translated=1`);
}
