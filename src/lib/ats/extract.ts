import "server-only";

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB
export type ExtractError = "no_file" | "too_large" | "bad_type" | "unreadable" | "empty";
export type Extracted = { ok: true; text: string; fileType: "pdf" | "docx"; pages?: number } | { ok: false; error: ExtractError };

/** Identifies the file by its bytes (never trusts the name or the browser's MIME type). */
export function sniffType(bytes: Uint8Array): "pdf" | "docx" | null {
  const head = Buffer.from(bytes.subarray(0, 5)).toString("latin1");
  if (head === "%PDF-") return "pdf";
  // DOCX = ZIP container that contains word/document.xml
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    const probe = Buffer.from(bytes.subarray(0, Math.min(bytes.length, 64 * 1024))).toString("latin1");
    if (probe.includes("word/")) return "docx";
  }
  return null;
}

/**
 * Extracts plain text from an uploaded resume. The file is processed in memory
 * and never stored. Executables and any other type are rejected.
 */
export async function extractResumeText(file: File | null): Promise<Extracted> {
  if (!file || typeof file === "string" || file.size === 0) return { ok: false, error: "no_file" };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "too_large" };
  const name = file.name.toLowerCase();
  if (!/\.(pdf|docx)$/.test(name)) return { ok: false, error: "bad_type" };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffType(bytes);
  if (!type || !name.endsWith(`.${type}`)) return { ok: false, error: "bad_type" };

  try {
    if (type === "pdf") {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes, { disableFontFace: true });
      if (pdf.numPages > 15) return { ok: false, error: "too_large" };
      const { text } = await extractText(pdf, { mergePages: false });
      const joined = (Array.isArray(text) ? text : [text]).join("\n").replace(/[ \t]+/g, " ").trim();
      if (joined.length < 30) return { ok: false, error: "empty" }; // scanned image or empty
      return { ok: true, text: joined.slice(0, 60_000), fileType: "pdf", pages: pdf.numPages };
    }
    const mammoth = await import("mammoth");
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    const text = value.replace(/\n{3,}/g, "\n\n").trim();
    if (text.length < 30) return { ok: false, error: "empty" };
    return { ok: true, text: text.slice(0, 60_000), fileType: "docx" };
  } catch {
    return { ok: false, error: "unreadable" };
  }
}
