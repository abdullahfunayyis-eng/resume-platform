import { chromium } from "playwright";
import { existsSync } from "node:fs";
// Run against a build started with E2E_HARNESS=1. Fixtures: WRITE_FIXTURES=1 npx vitest run src/lib/import/fixtures.test.ts
const base = process.env.BASE_URL || "http://localhost:3000";
const files = (process.env.FILES || "test-results/import-fixture.pdf,test-results/import-fixture.docx").split(",").filter((f) => existsSync(f));
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failed = 0;
const log = (ok, msg) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}: ${msg}`);
};

await page.goto(base + "/ar/dev/import-harness");
await page.getByRole("button", { name: "اقرأ الملف" }).click();
log(await page.locator("input[type=file]:invalid").count() === 1, "file is required");

for (const [n, f] of files.entries()) {
  await page.goto(base + "/ar/dev/import-harness");
  await page.setInputFiles("input[type=file]", f);
  await page.getByRole("button", { name: "اقرأ الملف" }).click();
  await page.getByText("هذا ما وجدناه في ملفك").waitFor({ timeout: 30000 });
  const text = await page.locator("main").innerText();
  log(text.includes("سالم العتيبي"), `${f}: name in reading order`);
  log(text.includes("محاسب — شركة الأفق"), `${f}: experience title — company`);
  log(text.includes("03/2021 – حتى الآن"), `${f}: dates`);
  log(text.includes("الإدارة") || text.includes("الادارة"), `${f}: reversed lam-alef repaired`);
  log(text.includes("Excel") && text.includes("برمجة مواقع"), `${f}: skills`);
  log(text.includes("إدارة المشاريع") || text.includes("ادارة المشاريع"), `${f}: certifications`);
  await page.screenshot({ path: `test-results/import-review-${n}.png`, fullPage: true });
  await page.getByRole("button", { name: "أنشئ السيرة وافتحها في المحرر" }).click();
  await page.waitForURL(/imported=1|login/, { timeout: 15000 }).then(() => log(true, `${f}: create → editor`), () => log(false, `${f}: create → editor`));
}

// Wrong file type is rejected by content, not by name
await page.goto(base + "/ar/dev/import-harness");
await page.setInputFiles("input[type=file]", { name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("MZ not really a pdf") });
await page.getByRole("button", { name: "اقرأ الملف" }).click();
await page.getByText("نقبل ملفات PDF وDOCX فقط").waitFor({ timeout: 15000 }).then(() => log(true, "fake PDF rejected"), () => log(false, "fake PDF rejected"));

log(errors.length === 0, `no page errors ${errors.join(" | ")}`);
await browser.close();
process.exit(failed ? 1 : 0);
