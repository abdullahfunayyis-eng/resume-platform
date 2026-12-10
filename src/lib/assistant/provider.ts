import "server-only";

/**
 * Optional external AI provider. OFF by default (AI_PROVIDER=none): the
 * platform works fully with the local rule-based engine. When enabled by the
 * operator, it is used only for users who opted in (user_settings.ai_processing_consent),
 * and every answer passes the fact guard before the user sees it.
 *
 *   AI_PROVIDER = none | openai-compatible | anthropic
 *   AI_API_KEY  = provider key (server-side only)
 *   AI_MODEL    = model id
 *   AI_BASE_URL = base URL for openai-compatible providers (e.g. https://api.groq.com/openai/v1)
 */
export type ProviderName = "openai-compatible" | "anthropic";
export type ProviderInfo = { enabled: false } | { enabled: true; name: ProviderName; model: string };

export function providerInfo(): ProviderInfo {
  const name = (process.env.AI_PROVIDER ?? "none").trim();
  const key = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();
  if (!key || !model) return { enabled: false };
  if (name === "anthropic") return { enabled: true, name, model };
  if (name === "openai-compatible" && process.env.AI_BASE_URL?.trim()) return { enabled: true, name, model };
  return { enabled: false };
}

export type Completion = { text: string; inputTokens: number | null; outputTokens: number | null };
export class ProviderError extends Error {
  constructor(public code: "not_configured" | "timeout" | "http_error" | "bad_response") {
    super(code);
  }
}

const TIMEOUT_MS = 25_000;

/** One chat completion. Never logs the prompt or the answer. */
export async function complete(system: string, user: string, maxTokens = 900, fetchImpl: typeof fetch = fetch): Promise<Completion> {
  const info = providerInfo();
  if (!info.enabled) throw new ProviderError("not_configured");
  const key = process.env.AI_API_KEY!.trim();
  let res: Response;
  try {
    if (info.name === "anthropic") {
      res = await fetchImpl("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: info.model, max_tokens: maxTokens, temperature: 0.2, system, messages: [{ role: "user", content: user }] }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } else {
      const base = process.env.AI_BASE_URL!.trim().replace(/\/$/, "");
      res = await fetchImpl(`${base}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: info.model,
          max_tokens: maxTokens,
          temperature: 0.2,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    }
  } catch (e) {
    throw new ProviderError(e instanceof Error && e.name === "TimeoutError" ? "timeout" : "http_error");
  }
  if (!res.ok) throw new ProviderError("http_error");
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!data) throw new ProviderError("bad_response");
  if (info.name === "anthropic") {
    const content = data.content as { type: string; text?: string }[] | undefined;
    const text = content?.filter((c) => c.type === "text").map((c) => c.text ?? "").join("") ?? "";
    const usage = data.usage as { input_tokens?: number; output_tokens?: number } | undefined;
    if (!text) throw new ProviderError("bad_response");
    return { text, inputTokens: usage?.input_tokens ?? null, outputTokens: usage?.output_tokens ?? null };
  }
  const choices = data.choices as { message?: { content?: string } }[] | undefined;
  const text = choices?.[0]?.message?.content ?? "";
  const usage = data.usage as { prompt_tokens?: number; completion_tokens?: number } | undefined;
  if (!text) throw new ProviderError("bad_response");
  return { text, inputTokens: usage?.prompt_tokens ?? null, outputTokens: usage?.completion_tokens ?? null };
}

/** Pulls the first JSON object/array out of a model answer (tolerates ```json fences). */
export function parseJson<T>(text: string): T | null {
  const m = /[[{][\s\S]*[\]}]/.exec(text.replace(/```(?:json)?/g, ""));
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as T;
  } catch {
    return null;
  }
}
