import { chromium } from "playwright";
import { existsSync, readFileSync } from "node:fs";
// Free ATS check (no account, nothing stored) + guides + SEO plumbing. Runs without a database.
const base = process.env.BASE_URL || "http://localhost:3000";
const data = readFileSync("src/lib/ats/engine.test.data.ts", "utf8");
const pick = (name) => data.split(`export const ${name} = \``)[1].split("`;")[0];
const job = pick("JOB_AR");
const resume = pick("RESUME_AR_GOOD");
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failed = 0;
const log = (ok, msg) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}: ${msg}`);
};

// 1) Free check is public and indexable
let res = await page.goto(base + "/ar/ats-check");
log(res.status() === 200 && !page.url().includes("/login"), "free check opens without an account");
log((await page.locator('link[rel="canonical"]').getAttribute("href"))?.endsWith("/ar/ats-check"), "canonical points to itself");
log((await page.locator('link[hreflang="en"]').getAttribute("href"))?.endsWith("/en/ats-check"), "hreflang link to the English page");
log((await page.locator('script[type="application/ld+json"]').allInnerTexts()).join("").includes('"FAQPage"'), "FAQ structured data");
log((await page.locator('meta[property="og:image"]').getAttribute("content"))?.includes("/og-ar.png"), "share image");

// 2) Validation, then a pasted resume produces a report
await page.getByRole("radio", { name: "لصق نص السيرة" }).click();
await page.getByLabel("نص السيرة الذاتية").fill("قصير");
await page.getByLabel(/نص إعلان الوظيفة/).fill(job);
await page.getByRole("button", { name: "افحص سيرتي الآن" }).click();
await page.getByText("الصق نص سيرتك كاملاً").waitFor({ timeout: 15000 });
log(true, "short pasted resume is rejected with a clear message");
log((await page.getByLabel(/نص إعلان الوظيفة/).inputValue()).length > 50, "job ad kept after the error");

await page.getByRole("radio", { name: "لصق نص السيرة" }).click();
await page.getByLabel("نص السيرة الذاتية").fill(resume);
await page.getByRole("button", { name: "افحص سيرتي الآن" }).click();
await page.getByRole("heading", { name: "تقرير التوافق" }).waitFor({ timeout: 20000 });
const report = await page.locator("main").innerText();
log(/الكلمات المفتاحية/.test(report) && /من 100|\/ 100/.test(report), "report shows score and keywords");
log(report.includes("نص ملصوق") && !report.includes("سيرة محفوظة في المنصة"), "pasted source labelled correctly");
log(report.includes("احفظ تقاريرك") && (await page.getByRole("link", { name: "إنشاء حساب" }).count()) >= 1, "sign-up invitation shown");
log(!report.includes("كيّف سيرتك") && (await page.locator('a[href*="/tailor"]').count()) === 0, "no account-only links in the public report");
log(await page.evaluate(() => document.activeElement?.id === "report"), "focus moves to the report");

// 2b) No job ad → general review
await page.goto(base + "/ar/ats-check");
await page.getByRole("radio", { name: "لصق نص السيرة" }).click();
await page.getByLabel("نص السيرة الذاتية").fill(resume);
await page.getByRole("button", { name: "افحص سيرتي الآن" }).click();
await page.getByRole("heading", { name: "تقييم السيرة العام" }).waitFor({ timeout: 20000 });
const general = await page.locator("main").innerText();
log(general.includes("الإنجازات القابلة للقياس") && general.includes("اكتمال أقسام السيرة"), "general review without a job ad");
log(!general.includes("موجودة في سيرتك ("), "no keyword lists in the general review");
log(general.includes("أعد الفحص مع لصق إعلان الوظيفة"), "suggests adding a job ad for a match score");

// 2c) A few stray characters in the ad are still flagged
await page.goto(base + "/ar/ats-check");
await page.getByRole("radio", { name: "لصق نص السيرة" }).click();
await page.getByLabel("نص السيرة الذاتية").fill(resume);
await page.getByLabel(/نص إعلان الوظيفة/).fill("محاسب");
await page.getByRole("button", { name: "افحص سيرتي الآن" }).click();
await page.getByText("إعلان الوظيفة قصير جداً").waitFor({ timeout: 15000 });
log(true, "a too-short job ad is rejected");

// 3) Upload path (sample Word file, made-up data)
if (existsSync("test-results/import-fixture.docx")) {
  await page.goto(base + "/ar/ats-check");
  await page.locator("#pc-file").setInputFiles("test-results/import-fixture.docx");
  await page.getByLabel(/نص إعلان الوظيفة/).fill(job);
  await page.getByRole("button", { name: "افحص سيرتي الآن" }).click();
  await page.getByRole("heading", { name: "تقرير التوافق" }).waitFor({ timeout: 20000 });
  log((await page.locator("main").innerText()).includes("import-fixture.docx"), "uploaded Word file analyzed");
}

// 4) Guides
res = await page.goto(base + "/ar/guides");
const idx = await page.locator("main").innerText();
log(res.status() === 200 && (await page.locator("main li h2 a").count()) === 10, "guides index lists 10 guides");
res = await page.goto(base + "/ar/guides/ats-resume");
log(res.status() === 200 && (await page.locator("h1").innerText()).includes("ATS"), "guide page renders");
log(!(await page.locator('meta[name="robots"]').evaluateAll((ms) => ms.map((m) => m.getAttribute("content") ?? ""))).join(" ").includes("noindex"), "approved guide is indexable");
log(!(await page.locator("main").innerText()).includes("مسودة بانتظار المراجعة"), "no draft notice on approved guide");
log((await page.locator('script[type="application/ld+json"]').allInnerTexts()).join("").includes('"Article"'), "article structured data");
await page.locator('nav[aria-labelledby="toc"] a').first().click();
log(page.url().includes("#what"), "table of contents links to sections");
res = await page.goto(base + "/en/guides/ats-resume");
log(page.url().endsWith("/ar/guides/ats-resume"), "English guide URL redirects to the Arabic guide");
res = await page.goto(base + "/ar/guides/nope");
log(res.status() === 404, "unknown guide is 404");
void idx;

// 5) robots / sitemap / ads off
const robots = await (await page.request.get(base + "/robots.txt")).text();
log(robots.includes("/*/ats$") && !/Disallow: \/\*\/ats\n/.test(robots), "robots no longer blocks /ats-check");
const sitemap = await (await page.request.get(base + "/sitemap.xml")).text();
log(sitemap.includes("/ar/ats-check</loc>") && sitemap.includes("/ar/guides</loc>"), "sitemap lists free check and guides index");
log((sitemap.match(/\/ar\/guides\/[a-z-]+<\/loc>/g) ?? []).length === 10, "sitemap lists all 10 approved guides");
log((await page.request.get(base + "/ads.txt")).status() === 404, "ads.txt off until AdSense is configured");
const csp = (await page.request.get(base + "/ar/ats-check")).headers()["content-security-policy"] ?? "";
log(!csp.includes("googlesyndication") && csp.includes("frame-src 'none'"), "no ad sources in CSP while ads are off");
log((await page.locator("ins.adsbygoogle").count()) === 0, "no ad slots rendered while ads are off");

log(errors.length === 0, `no page errors${errors.length ? ": " + errors.join(" | ") : ""}`);
await browser.close();
process.exit(failed ? 1 : 0);
