import { chromium } from "playwright";
import { readFileSync } from "node:fs";
// Run against a build started with E2E_HARNESS=1.
const base = process.env.BASE_URL || "http://localhost:3000";
const job = readFileSync("src/lib/ats/engine.test.data.ts", "utf8").split("export const JOB_PROCUREMENT_REAL = `")[1].split("`;")[0];
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failed = 0;
const log = (ok, msg) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}: ${msg}`);
};
const prepare = async () => {
  await page.goto(base + "/ar/dev/interview-harness");
  await page.getByLabel("نص الإعلان (مستحسن)").fill(job);
  await page.getByRole("button", { name: "جهّز أسئلتي" }).click();
  await page.getByText("أسئلة مقابلة «مندوب مشتريات»").waitFor({ timeout: 15000 });
};
await prepare();
const text = await page.locator("main").innerText();
log(text.includes("عرّفنا بنفسك."), "opening question");
log(text.includes("تظهر في سيرتك") && text.includes("يطلبها الإعلان ولا تظهر في سيرتك"), "matched skills and gaps shown");
log(text.includes("«متابعة طلبات الشراء ومطابقة الكميات مع الفواتير» (محاسب — شركة الأفق)"), "evidence quoted from the resume with context");
log(text.includes("خفض وقت الإقفال الشهري"), "question about the user's achievement");
log(text.includes("متى يمكنك المباشرة؟") && text.includes("أسئلة تطرحها أنت"), "practical questions and questions to ask");
await page.screenshot({ path: "test-results/interview-plan.png", fullPage: false });

// Practise one STAR answer
const card = page.locator("li", { hasText: "حدّثنا أكثر عن هذا: «خفض وقت الإقفال" }).first();
await card.getByText("تدرّب على الإجابة").click();
const answer = "عندما كنت محاسباً في شركة الأفق كان الإقفال الشهري يتأخر بسبب مطابقة الفواتير يدوياً. كانت مهمتي تسريع الإقفال دون أخطاء. قمت بتصميم ملف Excel يطابق طلبات الشراء مع الفواتير، واتفقت مع المشتريات على موعد ثابت للمستندات، ودرّبت زميلين عليه. والنتيجة أن الإقفال انخفض من 10 أيام إلى 6 أيام خلال ثلاثة أشهر.";
await card.getByRole("textbox").fill(answer);
await card.getByRole("button", { name: "راجع إجابتي" }).click();
const fb = await card.getByRole("status").innerText();
log(fb.includes("ذكرت الموقف") && fb.includes("وضّحت ما فعلته") && fb.includes("ذكرت النتيجة") && fb.includes("فيها رقم"), "STAR feedback recognises a complete answer");
await card.getByRole("textbox").fill("يعني قمنا بعمل جيد");
await card.getByRole("button", { name: "راجع إجابتي" }).click();
const fb2 = await card.getByRole("status").innerText();
log(fb2.includes("قصيرة") && fb2.includes("كلمات حشو: يعني") && fb2.includes("وضّح دورك"), "feedback flags short, filler, team-only answer");
await page.screenshot({ path: "test-results/interview-feedback.png", fullPage: false });

// Answer kept on this device
await prepare();
const card2 = page.locator("li", { hasText: "حدّثنا أكثر عن هذا: «خفض وقت الإقفال" }).first();
await card2.getByText("تدرّب على الإجابة").click();
log((await card2.getByRole("textbox").inputValue()) === "يعني قمنا بعمل جيد", "practice answer restored from this device");

log(errors.length === 0, `no page errors ${errors.join(" | ")}`);
await browser.close();
process.exit(failed ? 1 : 0);
