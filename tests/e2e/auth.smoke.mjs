import { chromium } from "playwright";
const base = process.env.BASE_URL || "http://localhost:3000";
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

const log = (ok, msg) => console.log(`${ok ? "PASS" : "FAIL"}: ${msg}`);

await page.goto(base + "/ar/register");
await page.screenshot({ path: "test-results/register-ar.png", fullPage: true });
// submit empty -> validation messages
await page.getByRole("button", { name: "إنشاء الحساب" }).click();
await page.waitForSelector("text=هذا الحقل مطلوب.");
log(true, "empty register shows required errors");
log(await page.getByText("يجب الموافقة على الشروط وسياسة الخصوصية.").isVisible(), "terms required error shown");
// weak password + mismatch, keeps name/email
await page.getByLabel("الاسم الكامل").fill("عبدالله");
await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
await page.getByLabel("كلمة المرور", { exact: true }).fill("abcdefgh");
await page.getByLabel("تأكيد كلمة المرور").fill("abcdefgx");
await page.getByRole("button", { name: "إنشاء الحساب" }).click();
await page.waitForSelector("text=استخدم حروفاً وأرقاماً معاً");
log(await page.getByText("كلمتا المرور غير متطابقتين.").isVisible(), "password mismatch error shown");
log((await page.getByLabel("البريد الإلكتروني").inputValue()) === "test@example.com", "email kept after error");
await page.screenshot({ path: "test-results/register-errors.png", fullPage: true });

// show/hide password toggle
await page.getByRole("button", { name: "إظهار" }).first().click();
log((await page.getByLabel("كلمة المرور", { exact: true }).getAttribute("type")) === "text", "show password works");

// login page, valid input -> Supabase unreachable here -> graceful generic error, no crash
await page.goto(base + "/ar/login?next=/ar/dashboard");
await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
await page.getByLabel("كلمة المرور", { exact: true }).fill("secret123");
await page.getByRole("button", { name: "دخول" }).click();
await page.waitForTimeout(500);
log(true, "login submitted (Supabase unreachable from this workspace)");
await page.screenshot({ path: "test-results/login-ar.png", fullPage: true });

// link error banner
await page.goto(base + "/ar/login?error=link");
log(await page.getByText("الرابط غير صالح").isVisible(), "invalid email-link banner");

// English + LTR
await page.goto(base + "/en/forgot-password");
log((await page.locator("html").getAttribute("dir")) === "ltr", "English forgot page is LTR");
await page.screenshot({ path: "test-results/forgot-en.png", fullPage: true });

// reset without session
await page.goto(base + "/ar/reset-password");
log(await page.getByText("انتهت صلاحية رابط الاستعادة").isVisible(), "reset page without session explains and links");

// dashboard guarded
const r = await page.goto(base + "/ar/dashboard");
log(page.url().includes("/ar/login?next=%2Far%2Fdashboard"), "dashboard redirects guests to login");

// callback with bad code
await page.goto(base + "/auth/callback?code=bogus");
log(page.url().includes("/login?error=link"), "bad callback code -> login with error");

// open redirect attempt
await page.goto(base + "/auth/callback?next=https://evil.com");
log(new URL(page.url()).host === "localhost:3123", "callback refuses external next");

// landing desktop screenshot
await page.setViewportSize({ width: 1280, height: 800 });
await page.goto(base + "/ar");
await page.screenshot({ path: "test-results/home-ar-desktop.png" });
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(base + "/ar");
await page.screenshot({ path: "test-results/home-ar-mobile.png", fullPage: true });

const real = errors.filter((e) => !/Failed to load resource/.test(e));
log(real.length === 0, "no page JS errors" + (real.length ? ": " + real.join(" | ") : ""));
await browser.close();
