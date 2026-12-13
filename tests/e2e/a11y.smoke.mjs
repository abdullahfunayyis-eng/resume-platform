import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
// Accessibility (axe-core, WCAG 2.1 A/AA) and narrow-screen overflow on every page.
// serious/critical violations and any horizontal overflow at 360px fail; minor/moderate are reported.
const base = process.env.BASE_URL || "http://localhost:3000";
const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const pages = (process.env.PATHS ||
  "/ar,/en,/ar/ats-check,/en/ats-check,/ar/guides,/en/guides,/ar/guides/ats-resume,/ar/guides/resume-keywords,/ar/login,/en/login,/ar/register,/ar/forgot-password,/ar/templates,/ar/contact,/ar/privacy,/en/terms,/ar/dev/editor-harness,/en/dev/editor-harness,/ar/dev/ats-harness,/ar/dev/import-harness,/ar/dev/interview-harness,/ar/dev/applications-harness"
).split(",");
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
let failed = 0;
for (const width of [360, 1280]) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  for (const p of pages) {
    const res = await page.goto(base + p, { waitUntil: "networkidle" });
    if (!res || res.status() >= 400) {
      console.log(`SKIP: ${p} @${width} (${res?.status()})`);
      continue;
    }
    const overflow = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth <= w + 1) return null;
      const bad = [...document.querySelectorAll("body *")].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && (r.right > w + 1 || r.left < -1) && getComputedStyle(el).position !== "fixed";
      });
      const leaf = bad.find((el) => !bad.some((o) => o !== el && el.contains(o))) ?? bad[0];
      return leaf ? `${leaf.tagName.toLowerCase()}.${String(leaf.className).slice(0, 60)} «${(leaf.textContent ?? "").trim().slice(0, 40)}»` : "unknown";
    });
    if (width === 360) {
      if (overflow) failed++;
      console.log(`${overflow ? "FAIL" : "PASS"}: ${p} @360 no horizontal overflow${overflow ? ` — ${overflow}` : ""}`);
    }
    if (width === 1280 && p.includes("/dev/")) continue; // axe once per page is enough for harnesses
    await page.addScriptTag({ content: axeSource });
    const r = await page.evaluate(async () => {
      const out = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
      return out.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, target: v.nodes[0]?.target?.join(" "), html: v.nodes[0]?.html?.slice(0, 120) }));
    });
    const serious = r.filter((v) => v.impact === "serious" || v.impact === "critical");
    if (serious.length) failed++;
    console.log(`${serious.length ? "FAIL" : "PASS"}: ${p} @${width} accessibility${r.length ? " — " + r.map((v) => `${v.id}(${v.impact},${v.n}) ${v.target}`).join(" | ") : ""}`);
  }
  await page.close();
}
// States reached after interaction
const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
const scan = async (name) => {
  await page.waitForFunction(() => document.title.length > 0, null, { timeout: 5000 }).catch(() => {});
  await page.addScriptTag({ content: axeSource });
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, target: v.nodes[0]?.target?.join(" ") })));
  const serious = r.filter((v) => v.impact === "serious" || v.impact === "critical");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  if (serious.length || overflow) failed++;
  console.log(`${serious.length || overflow ? "FAIL" : "PASS"}: ${name} accessibility + 360px${overflow ? " — overflow" : ""}${r.length ? " — " + r.map((v) => `${v.id}(${v.impact},${v.n}) ${v.target}`).join(" | ") : ""}`);
};
const job = readFileSync("src/lib/ats/engine.test.data.ts", "utf8").split("export const JOB_PROCUREMENT_REAL = `")[1].split("`;")[0];
await page.goto(base + "/ar/dev/interview-harness");
await page.getByLabel("نص الإعلان (مستحسن)").fill(job);
await page.getByRole("button", { name: "جهّز أسئلتي" }).click();
await page.getByText("أسئلة مقابلة").first().waitFor();
await page.locator("details summary").nth(2).click();
await scan("interview plan");
await page.goto(base + "/ar/dev/import-harness");
await page.setInputFiles("input[type=file]", "test-results/import-fixture.docx").catch(() => undefined);
if (await page.locator("input[type=file]").evaluate((i) => i.files.length).catch(() => 0)) {
  await page.getByRole("button", { name: "اقرأ الملف" }).click();
  await page.getByText("هذا ما وجدناه في ملفك").waitFor({ timeout: 30000 });
  await scan("import review");
}
await page.goto(base + "/ar/dev/applications-harness");
await page.getByRole("button", { name: "حفظ" }).click();
await page.getByText("هذا الحقل مطلوب.").first().waitFor();
await scan("application form with errors");
await page.goto(base + "/ar/register");
await page.getByRole("button", { name: "إنشاء الحساب" }).click();
await page.getByText("هذا الحقل مطلوب.").first().waitFor();
await scan("register form with errors");
await browser.close();
process.exit(failed ? 1 : 0);
