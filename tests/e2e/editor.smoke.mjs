import { chromium } from "playwright";
// Run against a build started with E2E_HARNESS=1
const base = process.env.BASE_URL || "http://localhost:3000";
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());
const log = (ok, msg) => console.log(`${ok ? "PASS" : "FAIL"}: ${msg}`);
const status = () => page.getByRole("status").first().innerText();
const waitSaved = async () => {
  await page.waitForTimeout(300);
  try { await page.waitForFunction(() => document.querySelector('[role=status]')?.textContent?.includes("تم الحفظ"), null, { timeout: 10000 }); }
  catch { console.log("STATUS AT TIMEOUT:", await status()); throw new Error("not saved"); }
};

// Legal pages + contact
for (const p of ["/ar/privacy", "/en/privacy", "/ar/terms", "/en/terms"]) {
  const r = await page.goto(base + p);
  const h2 = await page.locator("main h2").count();
  log(r.status() === 200 && h2 >= 8, `${p} renders (${h2} sections)`);
}
await page.goto(base + "/ar/privacy");
await page.screenshot({ path: "test-results/privacy-ar.png", fullPage: false });
await page.goto(base + "/ar/contact");
await page.waitForTimeout(2800);
await page.getByLabel("الاسم").fill("عبدالله");
await page.getByLabel("البريد الإلكتروني").fill("bad-email");
await page.getByLabel("الرسالة").fill("قصير");
await page.getByRole("button", { name: "إرسال الرسالة" }).click();
await page.waitForSelector("text=أدخل بريداً إلكترونياً صحيحاً.");
log(await page.getByText("الرسالة قصيرة جداً").isVisible(), "contact form validates email and message length");
await page.screenshot({ path: "test-results/contact-ar.png", fullPage: true });

// Editor harness
await page.goto(base + "/ar/dev/editor-harness");
log(await page.getByRole("heading", { name: "البيانات الشخصية" }).isVisible(), "editor opens on step 1");
await page.getByLabel("الاسم الكامل").fill("عبدالله ال سنان");
await page.getByLabel("البريد الإلكتروني").fill("abdullah@example.com");
await page.getByLabel("المدينة").fill("الرياض");
await waitSaved();
log(true, "autosave after typing: " + (await status()));

await page.getByRole("button", { name: "التالي" }).click();
await page.getByLabel("المسمى الوظيفي المستهدف").fill("محاسب أول");
await page.getByLabel("سنوات الخبرة").fill("abc5x");
log((await page.getByLabel("سنوات الخبرة").inputValue()) === "5", "years field keeps digits only");
await page.getByLabel("الملخص المهني").fill("محاسب بخبرة في القوائم المالية.");

await page.getByRole("button", { name: "التالي" }).click();
await page.getByRole("button", { name: "+ إضافة خبرة" }).click();
await page.getByLabel("المسمى الوظيفي", { exact: true }).fill("محاسب");
await page.getByLabel("اسم الشركة").fill("شركة الاختبار");
await page.getByLabel("تاريخ البداية").fill("2021-03");
await page.getByLabel("أعمل هنا حالياً").check();
log(await page.getByLabel("تاريخ النهاية").isDisabled(), "end date disabled for current job");
await page.getByLabel("المسؤوليات").fill("إعداد القيود اليومية\nالتسويات البنكية");
await page.getByRole("button", { name: "+ إضافة خبرة" }).click();
await page.getByLabel("المسمى الوظيفي", { exact: true }).nth(1).fill("محاسب مبتدئ");
await page.getByLabel("اسم الشركة").nth(1).fill("شركة سابقة");
// move second up
await page.getByRole("button", { name: "تحريك للأعلى" }).nth(1).click();
const firstLegend = await page.locator("fieldset legend").first().innerText();
log(firstLegend.includes("محاسب مبتدئ"), "reorder experience moves entry up");
await page.getByRole("button", { name: "حذف" }).first().click();
log((await page.locator("fieldset").count()) === 1, "remove experience (with confirm)");
await waitSaved();
log(true, "experience autosaved");

await page.getByRole("button", { name: "التالي" }).click();
await page.getByRole("button", { name: "+ إضافة مؤهل" }).click();
await page.getByLabel("الجامعة / الجهة التعليمية").fill("جامعة الملك سعود");
await page.getByLabel("سنة التخرج").fill("20x19");
log((await page.getByLabel("سنة التخرج").inputValue()) === "2019", "graduation year digits only");

await page.getByRole("button", { name: "التالي" }).click();
const tech = page.getByLabel("المهارات التقنية");
await tech.fill("Excel، SAP, Excel");
await tech.press("Enter");
const chips = await page.locator("fieldset ul li").allInnerTexts();
log(chips.length === 2 && chips.some((c) => c.includes("SAP")) && chips.some((c) => c.includes("Excel")), "skills split by comma, duplicates ignored: " + JSON.stringify(chips));

await page.getByRole("button", { name: "التالي" }).click();
await page.getByRole("button", { name: "+ إضافة دورة أو شهادة" }).click();
await page.getByLabel("اسم الدورة أو الشهادة").fill("SOCPA");
await page.getByRole("button", { name: "التالي" }).click();
await page.getByRole("button", { name: "+ إضافة لغة" }).click();
await page.getByLabel("اللغة", { exact: true }).fill("الإنجليزية");
await page.getByLabel("مستوى الإتقان").selectOption("advanced");

await page.getByRole("button", { name: "التالي" }).click();
log(await page.getByRole("heading", { name: "القالب والمعاينة" }).isVisible(), "reached step 8");
await page.getByRole("radio", { name: "Technical" }).click();
log((await page.getByRole("radio", { name: "Technical" }).getAttribute("aria-checked")) === "true", "template selection");
await page.getByRole("button", { name: "استخدام الترتيب المقترح لهذا القالب" }).click();
const firstSection = await page.locator("section ol li span").first().innerText();
log(firstSection.includes("الملخص المهني"), "recommended order applied: " + firstSection);
await waitSaved();

// Preview content check (inline preview on mobile step 8)
const preview = page.locator(".resume-doc").first();
const txt = await preview.innerText();
for (const needle of ["عبدالله ال سنان", "محاسب أول", "03/2021 – حتى الآن", "SAP", "الإنجليزية (متقدم)", "جامعة الملك سعود", "SOCPA"]) log(txt.includes(needle), "preview contains " + needle);
log(!txt.includes("محاسب مبتدئ"), "removed entry not in preview");
await page.screenshot({ path: "test-results/editor-step8.png", fullPage: true });

// Mobile preview overlay
await page.getByRole("button", { name: "معاينة", exact: true }).click();
log(await page.getByRole("dialog").isVisible(), "mobile preview opens");
await page.screenshot({ path: "test-results/editor-preview.png" });
await page.getByRole("button", { name: "إغلاق المعاينة" }).click();

// English resume + desktop layout
await page.setViewportSize({ width: 1280, height: 900 });
await page.goto(base + "/ar/dev/editor-harness");
await page.getByLabel("لغة السيرة الذاتية").selectOption("en");
await page.getByLabel("الاسم الكامل").fill("Abdullah");
await page.waitForTimeout(300);
const dir = await page.locator("aside .resume-doc").getAttribute("dir");
log(dir === "ltr" && (await page.locator("aside .resume-doc").innerText()).includes("Abdullah"), "English resume preview is LTR on desktop side panel");
await page.getByRole("button", { name: /الخبرات العملية/ }).click();
await page.screenshot({ path: "test-results/editor-desktop.png" });

await page.waitForTimeout(1800);
log((await status()).includes("تم الحفظ"), "final autosave status: " + (await status()));
log(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
await browser.close();
