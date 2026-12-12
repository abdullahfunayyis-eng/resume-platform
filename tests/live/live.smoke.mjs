import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
// Smoke test of a deployed site (read-only: no sign-up, no data written).
//   SITE_URL=https://resume-platform-hazel.vercel.app node tests/live/live.smoke.mjs
const site = (process.env.SITE_URL || "https://resume-platform-hazel.vercel.app").replace(/\/$/, "");
const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
let failed = 0;
const log = (ok, msg) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}: ${msg}`);
};

// 1) HTTP-level checks
const get = (p, init = {}) => fetch(site + p, { redirect: "manual", ...init });
const home = await get("/ar");
log(home.status === 200, `/ar responds 200 (${home.status})`);
const csp = home.headers.get("content-security-policy") ?? "";
log(csp.includes("default-src 'self'") && csp.includes("frame-ancestors 'none'") && csp.includes(".supabase.co"), "Content-Security-Policy present");
log((home.headers.get("strict-transport-security") ?? "").includes("max-age="), "HSTS present");
log(home.headers.get("x-content-type-options") === "nosniff", "nosniff present");
const root = await get("/");
log(root.status >= 300 && root.status < 400 && /\/(ar|en)$/.test(root.headers.get("location") ?? ""), "/ redirects to a locale");
for (const p of ["/ar/dashboard", "/ar/resumes", "/ar/ats", "/ar/cover-letters", "/ar/applications", "/ar/interview", "/ar/settings", "/ar/admin"]) {
  const r = await get(p);
  log(r.status >= 300 && r.status < 400 && (r.headers.get("location") ?? "").includes("/ar/login?next="), `${p} sends guests to login`);
}
for (const p of ["/api/account/export", "/api/resumes/00000000-0000-4000-8000-000000000000/export?format=pdf", "/api/cover-letters/00000000-0000-4000-8000-000000000000/export"]) {
  const r = await get(p);
  log(r.status === 401, `${p} refuses guests (${r.status})`);
}
const cb = await get("/auth/callback?next=https://evil.example");
log(!(cb.headers.get("location") ?? "").includes("evil.example"), "auth callback ignores external next");
const robots = await (await get("/robots.txt")).text();
log(robots.includes("Disallow") && robots.includes("/admin") && robots.includes("sitemap"), "robots.txt hides private areas");
const sitemap = await get("/sitemap.xml");
log(sitemap.status === 200 && (await sitemap.text()).includes("/ar/templates"), "sitemap.xml lists public pages");

// 2) Browser checks on public pages: renders, no errors, no CSP blocks, accessible, fits 360px
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
const problems = [];
page.on("pageerror", (e) => problems.push(e.message.slice(0, 160)));
page.on("console", (m) => (m.type() === "error" || /Content Security Policy|Refused to/i.test(m.text())) && problems.push(m.text().slice(0, 160)));
for (const p of ["/ar", "/en", "/ar/templates", "/ar/login", "/ar/register", "/ar/contact", "/ar/privacy", "/en/terms"]) {
  const before = problems.length;
  const res = await page.goto(site + p, { waitUntil: "networkidle" });
  await page.addScriptTag({ content: axeSource });
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] } })).violations.filter((x) => x.impact === "serious" || x.impact === "critical").map((x) => x.id));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  const issues = [...problems.slice(before), ...v, ...(overflow ? ["overflow@360"] : [])];
  log(res?.status() === 200 && !issues.length, `${p} renders cleanly${issues.length ? " — " + issues.join(" | ") : ""}`);
}
const tpl = await page.goto(site + "/ar/templates");
log((await page.locator("article h2").count()) >= 8 && tpl?.status() === 200, "templates load from the database (8 templates)");
await browser.close();
process.exit(failed ? 1 : 0);
