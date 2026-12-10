import { chromium } from "playwright";
// Run against a build started with E2E_HARNESS=1 (local engine, no auth, nothing stored).
const base = process.env.BASE_URL || "http://localhost:3000";
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failed = 0;
const log = (ok, msg) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}: ${msg}`);
};
const next = () => page.getByRole("button", { name: "التالي" }).first().click();

await page.goto(base + "/ar/dev/editor-harness");
await page.getByLabel("الاسم الكامل").fill("عبدالله ال سنان");
await next();

// Summary needs a title first
await page.getByRole("button", { name: "اقترح ملخصاً من بياناتك" }).click();
await page.getByText("اكتب المسمى المستهدف").waitFor();
log(true, "summary asks for a title instead of guessing");
log(await page.getByText("لا يضيف أي رقم أو معلومة لم تكتبها").isVisible(), "assistant explains it never invents facts");

// Experience with filler phrases
await next();
await page.getByRole("button", { name: "إضافة خبرة" }).click();
await page.getByLabel("المسمى الوظيفي", { exact: true }).fill("محاسب");
await page.getByLabel("اسم الشركة").fill("شركة الأفق");
await page.getByLabel("تاريخ البداية").fill("2019-01");
await page.getByLabel("أعمل هنا حالياً").check();
await page.getByLabel("المسؤوليات", { exact: true }).fill("مسؤول عن إعداد التقارير المالية الشهرية\nتم تسجيل القيود اليومية على نظام SAP");
await page.getByRole("button", { name: "حسّن الصياغة" }).first().click();
await page.getByText("اقتراحات الصياغة").first().waitFor().catch(() => {});
const region = page.getByRole("region", { name: "اقتراحات الصياغة" });
await region.waitFor();
log(await region.getByText("إعداد التقارير المالية الشهرية", { exact: true }).isVisible(), "bullet: «مسؤول عن» removed");
log(await region.getByText("تسجيل القيود اليومية على نظام SAP", { exact: true }).isVisible(), "bullet: «تم» removed");
log(await region.getByText("إن كان لديك رقم حقيقي").first().isVisible(), "metric hint shown without inventing a number");
await page.screenshot({ path: "test-results/assist-bullets.png", fullPage: true });
// untick the second, apply
await region.getByRole("checkbox").nth(1).uncheck();
await region.getByRole("button", { name: "طبّق المحدد" }).click();
const resp = await page.getByLabel("المسؤوليات", { exact: true }).inputValue();
log(resp === "إعداد التقارير المالية الشهرية\nتم تسجيل القيود اليومية على نظام SAP", "only the ticked bullet was applied");

// Back to summary: now it works and uses only entered facts
await page.getByRole("button", { name: "السابق" }).first().click();
await page.getByLabel("المسمى الوظيفي المستهدف").fill("محاسب أول");
await page.getByRole("button", { name: "اقترح ملخصاً من بياناتك" }).click();
const sum = page.getByRole("region", { name: "اقترح ملخصاً من بياناتك" });
await sum.waitFor();
const text = await sum.locator("p[dir=auto]").first().innerText();
log(text.startsWith("محاسب أول") && text.includes("شركة الأفق") && !/\d{2,}%/.test(text), `summary built from facts: ${text}`);
log(await sum.getByText("المعلومات المستخدمة من سيرتك").isVisible(), "facts used are listed");
await sum.getByRole("button", { name: "استخدم هذا الملخص" }).click();
log((await page.getByLabel("الملخص المهني").inputValue()) === text, "summary applied only on click");

// Skills found in the user's own experience
for (let i = 0; i < 3; i++) await next();
await page.getByRole("button", { name: "اقترح مهارات من خبراتك" }).click();
await page.getByText("مهارات ذكرتها في خبراتك").waitFor();
await page.screenshot({ path: "test-results/assist-skills.png", fullPage: true });
const sap = page.getByRole("button", { name: "+ SAP" });
log(await sap.isVisible(), "SAP suggested from the experience text");
await sap.click();
log(await page.getByText("✓ SAP").isVisible(), "skill added on click");

log(errors.length === 0, `no page errors ${errors.join(" | ")}`);
await browser.close();
process.exit(failed ? 1 : 0);
