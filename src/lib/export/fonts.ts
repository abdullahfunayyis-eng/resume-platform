import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

let cached: string | null = null;

/**
 * @font-face rules for Readex Pro (Arabic + Latin glyphs) with the
 * font files inlined as data URIs, so the PDF renderer needs no network
 * access and no system fonts. Cached per server instance.
 *
 * Why Readex Pro: fonts with decorative Arabic ligatures (e.g. IBM Plex Sans
 * Arabic, Noto) make Chromium write PDF text that ATS parsers read back with
 * letters swapped. Readex Pro measured as well as Word/LibreOffice PDFs.
 */
export async function embeddedFontCss(): Promise<string> {
  if (cached) return cached;
  const dir = path.join(process.cwd(), "node_modules/@fontsource/readex-pro");
  const parts: string[] = [];
  for (const weight of [400, 600, 700]) {
    let css = await readFile(path.join(dir, `${weight}.css`), "utf8");
    // keep only the subsets a resume needs
    css = css
      .split("/* ")
      .filter((block) => /-(arabic|latin|latin-ext)-\d{3}-normal \*\//.test(block))
      .map((block) => "/* " + block)
      .join("");
    const files = [...css.matchAll(/url\(\.\/files\/([^)]+\.woff2)\)/g)].map((m) => m[1]);
    for (const file of new Set(files)) {
      const b64 = (await readFile(path.join(dir, "files", file))).toString("base64");
      css = css.split(`url(./files/${file})`).join(`url(data:font/woff2;base64,${b64})`);
    }
    // drop the .woff fallbacks (woff2 is enough for Chromium)
    css = css.replace(/,\s*url\(\.\/files\/[^)]+\.woff\) format\('woff'\)/g, "");
    parts.push(css);
  }
  cached = parts.join("\n");
  return cached;
}
