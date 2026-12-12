import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const auth = { exchangeCodeForSession: vi.fn(), verifyOtp: vi.fn() };
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth }) }));
const { GET } = await import("./route");

const go = async (qs: string, cookie?: string) => {
  const req = new NextRequest(`https://site.test/auth/callback?${qs}`, { headers: cookie ? { cookie } : {} });
  const res = await GET(req);
  return { status: res.status, to: res.headers.get("location") ?? "" };
};

describe("auth callback", () => {
  beforeEach(() => {
    auth.verifyOtp.mockResolvedValue({ error: null });
    auth.exchangeCodeForSession.mockResolvedValue({ error: null });
  });

  it("confirms sign-up with token_hash and lands on the dashboard in the link's language", async () => {
    const r = await go("token_hash=abc&type=email&lang=en", "locale=ar");
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: "abc", type: "email" });
    expect(r.to).toBe("https://site.test/en/dashboard");
  });

  it("sends password recovery to the reset page", async () => {
    expect((await go("token_hash=abc&type=recovery&lang=ar")).to).toBe("https://site.test/ar/reset-password");
  });

  it("sends a confirmed email change to settings", async () => {
    expect((await go("token_hash=abc&type=email_change&lang=ar")).to).toBe("https://site.test/ar/settings");
  });

  it("falls back to the cookie, then Arabic, when lang is missing or bogus", async () => {
    expect((await go("token_hash=abc&type=email&lang=", "locale=en")).to).toBe("https://site.test/en/dashboard");
    expect((await go("token_hash=abc&type=email&lang=xx")).to).toBe("https://site.test/ar/dashboard");
  });

  it("keeps an explicit safe next and ignores an external one", async () => {
    expect((await go("code=c&next=%2Far%2Fresumes")).to).toBe("https://site.test/ar/resumes");
    expect((await go("code=c&next=https%3A%2F%2Fevil.example")).to).toBe("https://site.test/ar/dashboard");
  });

  it("sends expired or bad links to login with an error", async () => {
    auth.verifyOtp.mockResolvedValue({ error: { message: "expired" } });
    expect((await go("token_hash=old&type=recovery&lang=en")).to).toBe("https://site.test/en/login?error=link");
    expect((await go("lang=ar")).to).toBe("https://site.test/ar/login?error=link");
  });
});
