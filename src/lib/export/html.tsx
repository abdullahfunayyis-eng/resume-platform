import "server-only";
import { renderStatic } from "./render-static";
import { ResumeDocument, type RenderConfig } from "@/components/resume/resume-document";
import type { ResumeDoc } from "@/lib/resume/schema";
import { embeddedFontCss } from "./fonts";

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Full standalone HTML document for the PDF renderer (no external requests). */
export async function resumeHtml(doc: ResumeDoc, config: RenderConfig): Promise<string> {
  const body = renderStatic(<ResumeDocument doc={doc} config={config} />);
  const fonts = await embeddedFontCss();
  const title = escape(doc.personal.full_name.trim() || doc.title);
  return `<!DOCTYPE html>
<html lang="${doc.locale}" dir="${doc.locale === "ar" ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8">
<title>${title}</title>
<style>
${fonts}
@page { size: A4; margin: 14mm 15mm; }
html, body { margin: 0; padding: 0; background: #fff; }
body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
/* Same base as the in-app preview (Tailwind preflight resets these) */
.resume-doc p, .resume-doc ul, .resume-doc h1, .resume-doc h2, .resume-doc h3 { margin: 0; }
h2 { break-after: avoid; }
h3, li, p { break-inside: avoid; }
</style>
</head>
<body>${body}</body>
</html>`;
}
