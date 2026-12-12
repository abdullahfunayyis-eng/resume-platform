import { chromium } from "playwright";
// (/templates needs the database, so it is checked by the live smoke test instead.)
// Visits pages and fails on any Content-Security-Policy violation or page error.
const base = process.env.BASE_URL || "http://localhost:3000";
const paths = (process.env.PATHS || "/ar,/en,/ar/login,/ar/register,/ar/contact,/ar/privacy,/ar/dev/editor-harness,/ar/dev/ats-harness,/ar/dev/import-harness,/ar/dev/interview-harness,/ar/dev/applications-harness").split(",");
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage();
const problems = [];
page.on("console", (m) => /Content Security Policy|Refused to/i.test(m.text()) && problems.push(m.text().slice(0, 200)));
page.on("pageerror", (e) => problems.push(e.message.slice(0, 200)));
let failed = 0;
for (const p of paths) {
  const before = problems.length;
  const res = await page.goto(base + p, { waitUntil: "networkidle" });
  const ok = res && res.status() < 400 && problems.length === before;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}: ${p} (${res?.status()}) ${problems.slice(before).join(" | ")}`);
}
await browser.close();
process.exit(failed ? 1 : 0);
