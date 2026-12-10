import { chromium } from "playwright";
// Run against a build started with E2E_HARNESS=1.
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
await page.goto(base + "/ar/dev/applications-harness");
const due = await page.getByTestId("due").innerText();
log(due.includes("متأخرة 2 يوم") && due.includes("اليوم") && due.includes("بعد 3 يوم"), `follow-up labels: ${due.replace(/\n/g, " | ")}`);

// Validation keeps what the user typed
await page.getByLabel("المسمى الوظيفي").fill("مندوب مشتريات");
await page.getByLabel("رابط الإعلان (اختياري)").fill("not a link");
await page.getByLabel("ملاحظات (اختياري)").fill("قابلت مدير المشتريات");
await page.getByLabel("السيرة المستخدمة").selectOption({ label: "سيرتي" });
await page.getByRole("button", { name: "حفظ" }).click();
await page.getByText("هذا الحقل مطلوب.").waitFor();
log(true, "missing company is reported");
log(await page.getByText("أدخل رابطاً صحيحاً").isVisible(), "bad link is reported");
log((await page.getByLabel("المسمى الوظيفي").inputValue()) === "مندوب مشتريات", "typed job title kept after error");
log((await page.getByLabel("ملاحظات (اختياري)").inputValue()) === "قابلت مدير المشتريات", "typed notes kept after error");
log((await page.getByLabel("السيرة المستخدمة").inputValue()) === "00000000-0000-4000-8000-0000000000aa", "selected resume kept after error");
await page.screenshot({ path: "test-results/applications-form.png", fullPage: true });

await page.getByLabel("الجهة").fill("وزارة الصحة");
await page.getByLabel("رابط الإعلان (اختياري)").fill("https://jadarat.sa/job/123");
await page.getByRole("button", { name: "حفظ" }).click();
await page.waitForTimeout(800);
log(!(await page.getByText("هذا الحقل مطلوب.").isVisible()), "valid form passes validation");

// Quick status change; refusal reverts
const sel = page.getByTestId("status").getByRole("combobox");
await sel.selectOption("interview");
await page.waitForTimeout(500);
log((await sel.inputValue()) === "interview", "status changes");
await sel.selectOption("rejected");
await page.waitForTimeout(800);
log((await sel.inputValue()) === "interview", "status reverts when the server refuses");

log(errors.length === 0, `no page errors ${errors.join(" | ")}`);
await browser.close();
process.exit(failed ? 1 : 0);
