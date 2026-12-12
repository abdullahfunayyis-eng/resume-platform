import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

let signedIn = false;
vi.mock("@/lib/supabase/proxy", () => ({
  updateSession: async (_req: NextRequest, res: NextResponse) => ({ response: res, user: signedIn ? { sub: "u1" } : null }),
}));
const { proxy } = await import("./proxy");

const req = (path: string, init: { cookie?: string; lang?: string } = {}) =>
  new NextRequest(new URL(path, "https://example.test"), {
    headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...(init.lang ? { "accept-language": init.lang } : {}) },
  });
const location = (r: Response) => (r.headers.get("location") ? new URL(r.headers.get("location")!) : null);

describe("proxy: locale prefix", () => {
  beforeEach(() => void (signedIn = false));
  it("adds the locale from the cookie, then the browser language, defaulting to Arabic", async () => {
    expect(location(await proxy(req("/dashboard", { cookie: "locale=en" })))!.pathname).toBe("/en/dashboard");
    expect(location(await proxy(req("/", { lang: "en-US,en;q=0.9" })))!.pathname).toBe("/en");
    expect(location(await proxy(req("/templates", { lang: "fr-FR" })))!.pathname).toBe("/ar/templates");
  });
  it("keeps the query string", async () => {
    expect(location(await proxy(req("/ats?x=1", { cookie: "locale=ar" })))!.search).toBe("?x=1");
  });
  it("remembers the locale in a cookie", async () => {
    const r = await proxy(req("/en/privacy"));
    expect(r.cookies.get("locale")?.value).toBe("en");
  });
});

describe("proxy: private areas", () => {
  beforeEach(() => void (signedIn = false));
  const privatePaths = ["/dashboard", "/resumes", "/resumes/abc/edit", "/resumes/import", "/ats", "/ats/abc/tailor", "/cover-letters/new", "/applications", "/applications/abc", "/interview", "/settings", "/admin", "/admin/users"];
  it.each(privatePaths)("guests are sent to login from %s, with a return path", async (p) => {
    const loc = location(await proxy(req(`/ar${p}?q=1`)));
    expect(loc?.pathname).toBe("/ar/login");
    expect(loc?.searchParams.get("next")).toBe(`/ar${p}?q=1`);
  });
  it.each(["", "/templates", "/privacy", "/terms", "/contact", "/login", "/register"])("public page /ar%s is open to guests", async (p) => {
    expect((await proxy(req(`/ar${p}`))).headers.get("location")).toBeNull();
  });
  it("doesn't treat look-alike paths as private", async () => {
    expect((await proxy(req("/ar/atsx"))).headers.get("location")).toBeNull();
  });
});

describe("proxy: signed-in users", () => {
  beforeEach(() => void (signedIn = true));
  it.each(["/login", "/register", "/forgot-password"])("are sent from %s to the dashboard", async (p) => {
    const loc = location(await proxy(req(`/en${p}?next=/x`)));
    expect(loc?.pathname).toBe("/en/dashboard");
    expect(loc?.search).toBe("");
  });
  it("can open private pages and reset-password", async () => {
    expect((await proxy(req("/ar/settings"))).headers.get("location")).toBeNull();
    expect((await proxy(req("/ar/reset-password"))).headers.get("location")).toBeNull();
  });
});
