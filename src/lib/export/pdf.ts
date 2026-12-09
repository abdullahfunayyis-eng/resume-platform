import "server-only";

/**
 * Renders HTML to a PDF with headless Chromium.
 * On Vercel/Lambda it uses @sparticuz/chromium; locally it uses an installed
 * Chrome (CHROME_PATH or common locations).
 */
export async function htmlToPdf(html: string, title: string): Promise<Uint8Array> {
  const puppeteer = (await import("puppeteer-core")).default;
  const onServerless = !!(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

  let executablePath: string;
  let args: string[];
  if (onServerless) {
    const chromium = (await import("@sparticuz/chromium")).default;
    chromium.setGraphicsMode = false;
    executablePath = await chromium.executablePath();
    args = await puppeteer.defaultArgs({ args: chromium.args, headless: "shell" });
  } else {
    executablePath = process.env.CHROME_PATH || "/usr/bin/google-chrome";
    args = ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"];
  }

  const browser = await puppeteer.launch({ executablePath, args, headless: "shell" });
  try {
    const page = await browser.newPage();
    // Block every network request: the document is fully self-contained.
    await page.setRequestInterception(true);
    page.on("request", (req) => (req.url().startsWith("data:") ? req.continue() : req.abort()));
    await page.setContent(html, { waitUntil: "load", timeout: 20_000 });
    // Load every embedded face explicitly: fonts.ready alone can resolve before
    // lazily-loaded (unicode-range) faces start, which silently falls back to
    // system fonts that don't exist on the server.
    const loaded = await page.evaluate(async () => {
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
      await document.fonts.ready;
      return [...document.fonts].filter((f) => f.status === "loaded").length;
    });
    if (loaded === 0) throw new Error("PDF fonts failed to load");
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      tagged: true,
      outline: false,
      displayHeaderFooter: false,
    });
    void title;
    return pdf;
  } finally {
    await browser.close();
  }
}
