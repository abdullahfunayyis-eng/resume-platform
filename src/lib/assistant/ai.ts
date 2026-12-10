import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { unsupportedFacts } from "./facts";
import { complete, parseJson, providerInfo, ProviderError } from "./provider";

/**
 * AI-provider versions of the assistant features. Each one:
 *  - is called only when the provider is enabled AND the user consented;
 *  - sends the minimum text needed, never stores prompts or answers;
 *  - rejects any answer that adds numbers or names not in the user's text;
 *  - meters usage in ai_requests (feature, tokens, latency, status — no content).
 * Callers fall back to the local engine whenever this returns a non-ok result.
 */
export type AiFeature = "summary" | "bullets" | "cover_letter" | "translate";
export type AiResult<T> = { ok: true; value: T } | { ok: false; reason: "unavailable" | "error" | "invented_facts"; invented?: string[] };

const RULES = {
  ar: `أنت مساعد لكتابة السير الذاتية للباحثين عن عمل في السعودية والخليج.
قواعد صارمة:
- استخدم فقط المعلومات الموجودة في «السيرة». لا تضف أي رقم أو نسبة أو تاريخ أو جهة عمل أو أداة أو شهادة أو مؤهل أو إنجاز غير موجود.
- إن نقصت معلومة فاتركها؛ لا تخمّن.
- الإعلان الوظيفي (إن وُجد) لترتيب الأولويات فقط؛ لا تنسب للمستخدم مهارة لم يذكرها.
- اكتب بالعربية الفصحى المهنية، بصياغة محايدة لا تحدد الجنس، ودون مبالغة.
- أعد JSON فقط دون أي نص آخر.`,
  en: `You help job seekers in Saudi Arabia and the GCC write resumes.
Strict rules:
- Use ONLY facts present in the RESUME. Never add numbers, percentages, dates, employers, tools, certifications, degrees or achievements that are not there.
- If information is missing, leave it out; never guess.
- The JOB AD (if any) only sets priorities; never attribute a skill the user did not state.
- Write concise professional English without exaggeration.
- Return JSON only, nothing else.`,
};

async function meter(
  supabase: SupabaseClient,
  userId: string,
  feature: AiFeature,
  status: "success" | "error" | "fallback_local",
  extra: { model?: string; provider?: string; latency: number; inputTokens?: number | null; outputTokens?: number | null; error?: string },
) {
  await supabase.from("ai_requests").insert({
    user_id: userId,
    feature,
    provider: extra.provider ?? "none",
    model: extra.model ?? null,
    status,
    input_tokens: extra.inputTokens ?? null,
    output_tokens: extra.outputTokens ?? null,
    latency_ms: extra.latency,
    error_code: extra.error?.slice(0, 80) ?? null,
  });
}

async function run<T>(
  ctx: { supabase: SupabaseClient; userId: string },
  feature: AiFeature,
  locale: "ar" | "en",
  prompt: string,
  pick: (json: unknown) => T | null,
  check: (value: T) => string[],
  maxTokens?: number,
): Promise<AiResult<T>> {
  const info = providerInfo();
  if (!info.enabled) return { ok: false, reason: "unavailable" };
  const started = Date.now();
  const base = { provider: info.name, model: info.model };
  try {
    const out = await complete(RULES[locale], prompt, maxTokens);
    const value = pick(parseJson(out.text));
    const latency = Date.now() - started;
    if (value === null) {
      await meter(ctx.supabase, ctx.userId, feature, "fallback_local", { ...base, latency, inputTokens: out.inputTokens, outputTokens: out.outputTokens, error: "bad_json" });
      return { ok: false, reason: "error" };
    }
    const invented = check(value);
    if (invented.length) {
      await meter(ctx.supabase, ctx.userId, feature, "fallback_local", { ...base, latency, inputTokens: out.inputTokens, outputTokens: out.outputTokens, error: "invented_facts" });
      return { ok: false, reason: "invented_facts", invented };
    }
    await meter(ctx.supabase, ctx.userId, feature, "success", { ...base, latency, inputTokens: out.inputTokens, outputTokens: out.outputTokens });
    return { ok: true, value };
  } catch (e) {
    await meter(ctx.supabase, ctx.userId, feature, "error", { ...base, latency: Date.now() - started, error: e instanceof ProviderError ? e.code : "unknown" });
    return { ok: false, reason: "error" };
  }
}

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

export function aiSummary(ctx: { supabase: SupabaseClient; userId: string }, locale: "ar" | "en", resumeText: string, jobText?: string) {
  const prompt = `${locale === "ar" ? "اكتب ملخصاً مهنياً من 2 إلى 4 جمل (بين 250 و600 حرف)." : "Write a 2–4 sentence professional summary (250–600 characters)."}
Return: {"summary": "..."}

<RESUME>
${resumeText.slice(0, 8000)}
</RESUME>${jobText ? `\n\n<JOB_AD>\n${jobText.slice(0, 4000)}\n</JOB_AD>` : ""}`;
  return run(ctx, "summary", locale, prompt, (j) => str((j as { summary?: unknown })?.summary, 3000), (v) => unsupportedFacts(resumeText, v));
}

export function aiBullets(ctx: { supabase: SupabaseClient; userId: string }, locale: "ar" | "en", resumeText: string, bullets: string[]) {
  const prompt = `${locale === "ar" ? "أعد صياغة كل بند ليبدأ بفعل أو مصدر قوي وبإيجاز، دون إضافة أي معلومة. أعد العدد نفسه من البنود وبالترتيب نفسه." : "Rewrite each bullet to start with a strong action verb, concisely, adding no information. Return the same number of bullets in the same order."}
Return: {"bullets": ["...", "..."]}

<BULLETS>
${JSON.stringify(bullets)}
</BULLETS>

<RESUME>
${resumeText.slice(0, 6000)}
</RESUME>`;
  return run(
    ctx,
    "bullets",
    locale,
    prompt,
    (j) => {
      const arr = (j as { bullets?: unknown })?.bullets;
      return Array.isArray(arr) && arr.length === bullets.length && arr.every((x) => typeof x === "string") ? (arr as string[]).map((x) => x.trim().slice(0, 600)) : null;
    },
    (v) => v.flatMap((b, i) => unsupportedFacts(bullets[i] + "\n" + resumeText, b)),
  );
}

export function aiCoverLetter(
  ctx: { supabase: SupabaseClient; userId: string },
  locale: "ar" | "en",
  resumeText: string,
  job: { company: string; title: string; text: string },
) {
  const known = `${job.company}\n${job.title}`;
  const prompt = `${locale === "ar" ? "اكتب خطاب تقديم رسمياً (180–300 كلمة) لهذه الوظيفة. إن لم يُذكر اسم الجهة فاكتب [اسم الجهة] كما هو. اختم باسم صاحب السيرة." : "Write a formal cover letter (180–300 words) for this job. If the company name is missing write [Company name] literally. Sign with the resume owner's name."}
Return: {"letter": "..."}

${locale === "ar" ? "الجهة" : "Company"}: ${job.company || "-"}
${locale === "ar" ? "المسمى" : "Job title"}: ${job.title || "-"}

<RESUME>
${resumeText.slice(0, 8000)}
</RESUME>${job.text ? `\n\n<JOB_AD>\n${job.text.slice(0, 4000)}\n</JOB_AD>` : ""}`;
  return run(ctx, "cover_letter", locale, prompt, (j) => str((j as { letter?: unknown })?.letter, 10000), (v) => unsupportedFacts(resumeText + "\n" + known, v), 1400);
}

/** Translates resume text fields. Numbers and Latin names must survive unchanged. */
export function aiTranslate(ctx: { supabase: SupabaseClient; userId: string }, target: "ar" | "en", items: string[]) {
  const prompt = `${target === "en" ? "Translate each item to professional resume English. Keep names of people, companies, tools and certifications as they are (transliterate Arabic names). Keep every number." : "ترجم كل عنصر إلى عربية مهنية مناسبة للسير الذاتية. أبقِ أسماء الأدوات والشهادات اللاتينية كما هي، وأبقِ كل رقم."}
Return: {"items": ["..."]} with exactly ${items.length} items in the same order. Empty strings stay empty.

<ITEMS>
${JSON.stringify(items)}
</ITEMS>`;
  return run(
    ctx,
    "translate",
    target,
    prompt,
    (j) => {
      const arr = (j as { items?: unknown })?.items;
      return Array.isArray(arr) && arr.length === items.length && arr.every((x) => typeof x === "string") ? (arr as string[]) : null;
    },
    // A translation may transliterate names, so only numbers are checked here.
    (v) => v.flatMap((t, i) => unsupportedFacts(items[i], t.replace(/\b[A-Z][\w&+#.-]*\b/g, ""))),
    3500,
  );
}
