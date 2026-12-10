import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { complete, parseJson, providerInfo } from "./provider";
import { aiSummary, aiTranslate } from "./ai";

const ENV = { ...process.env };
afterEach(() => {
  process.env = { ...ENV };
  vi.restoreAllMocks();
});

function fakeSupabase() {
  const rows: Record<string, unknown>[] = [];
  const client = { from: () => ({ insert: async (r: Record<string, unknown>) => (rows.push(r), { error: null }) }) } as unknown as SupabaseClient;
  return { client, rows };
}
const openAiReply = (content: string) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 100, completion_tokens: 40 } }), { status: 200 });

function enableOpenAi() {
  process.env.AI_PROVIDER = "openai-compatible";
  process.env.AI_API_KEY = "test-key";
  process.env.AI_MODEL = "test-model";
  process.env.AI_BASE_URL = "https://example.test/v1";
}

describe("provider config", () => {
  it("is off unless fully configured", () => {
    process.env.AI_PROVIDER = "none";
    expect(providerInfo().enabled).toBe(false);
    process.env.AI_PROVIDER = "openai-compatible";
    process.env.AI_API_KEY = "k";
    process.env.AI_MODEL = "m";
    delete process.env.AI_BASE_URL;
    expect(providerInfo().enabled).toBe(false);
    process.env.AI_BASE_URL = "https://x.test/v1";
    expect(providerInfo()).toEqual({ enabled: true, name: "openai-compatible", model: "m" });
  });
  it("parses JSON even inside code fences", () => {
    expect(parseJson<{ a: number }>('```json\n{"a": 1}\n```')).toEqual({ a: 1 });
    expect(parseJson("no json")).toBeNull();
  });
  it("sends the key only in the Authorization header", async () => {
    enableOpenAi();
    const f = vi.fn<(url: string | URL | Request, init?: RequestInit) => Promise<Response>>(async () => openAiReply('{"x":1}'));
    await complete("sys", "user", 50, f as unknown as typeof fetch);
    const [url, init] = f.mock.calls[0];
    expect(String(url)).toBe("https://example.test/v1/chat/completions");
    expect((init!.headers as Record<string, string>).authorization).toBe("Bearer test-key");
    expect(String(init!.body)).not.toContain("test-key");
  });
});

describe("AI answers pass the fact guard", () => {
  const resume = "Accountant at Horizon Co. since 2021. Skills: Excel, SAP.";
  it("accepts a faithful answer and meters it without content", async () => {
    enableOpenAi();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(openAiReply('{"summary":"Accountant at Horizon Co. since 2021, skilled in Excel and SAP."}'));
    const { client, rows } = fakeSupabase();
    const r = await aiSummary({ supabase: client, userId: "u1" }, "en", resume);
    expect(r).toEqual({ ok: true, value: "Accountant at Horizon Co. since 2021, skilled in Excel and SAP." });
    expect(rows[0]).toMatchObject({ user_id: "u1", feature: "summary", status: "success", input_tokens: 100, output_tokens: 40 });
    expect(JSON.stringify(rows)).not.toContain("Horizon"); // no resume content in logs
  });
  it("rejects an answer that invents a number or a tool", async () => {
    enableOpenAi();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(openAiReply('{"summary":"Accountant who cut costs by 30% using Oracle."}'));
    const { client, rows } = fakeSupabase();
    const r = await aiSummary({ supabase: client, userId: "u1" }, "en", resume);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe("invented_facts");
      expect(r.invented).toEqual(expect.arrayContaining(["30", "Oracle"]));
    }
    expect(rows[0]).toMatchObject({ status: "fallback_local", error_code: "invented_facts" });
  });
  it("reports provider errors without throwing", async () => {
    enableOpenAi();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("nope", { status: 500 }));
    const { client, rows } = fakeSupabase();
    expect(await aiSummary({ supabase: client, userId: "u1" }, "en", resume)).toEqual({ ok: false, reason: "error" });
    expect(rows[0]).toMatchObject({ status: "error", error_code: "http_error" });
  });
  it("is unavailable when not configured (no request made)", async () => {
    process.env.AI_PROVIDER = "none";
    const spy = vi.spyOn(globalThis, "fetch");
    const { client } = fakeSupabase();
    expect(await aiSummary({ supabase: client, userId: "u1" }, "en", resume)).toEqual({ ok: false, reason: "unavailable" });
    expect(spy).not.toHaveBeenCalled();
  });
  it("translation must keep every number", async () => {
    enableOpenAi();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(openAiReply('{"items":["Cut closing time from 10 to 5 days", ""]}'));
    const { client } = fakeSupabase();
    const r = await aiTranslate({ supabase: client, userId: "u1" }, "en", ["خفض وقت الإقفال من 10 إلى 6 أيام", ""]);
    expect(r.ok).toBe(false);
  });
});
