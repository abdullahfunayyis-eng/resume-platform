import "server-only";
import { visualToLogical } from "@/lib/import/bidi";
import { lacksLineBreaks, linesFromItems, type PdfItem } from "./pdf-lines";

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
      const { extractText, extractTextItems, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes, { disableFontFace: true });
      if (pdf.numPages > 15) return { ok: false, error: "too_large" };
      const { text } = await extractText(pdf, { mergePages: false });
      let joined = (Array.isArray(text) ? text : [text]).join("\n").replace(/[ \t]+/g, " ").trim();
      if (lacksLineBreaks(joined)) {
        // the file has no end-of-line marks: rebuild lines from where the words sit on the page
        const { items } = await extractTextItems(pdf);
        const rebuilt = (items as PdfItem[][]).map((page) => linesFromItems(page)).join("\n").trim();
        if (rebuilt.length >= joined.length * 0.8) joined = rebuilt;
      }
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

/**
 * Text ready for the ATS engine: presentation-form glyphs folded to normal letters,
 * and Arabic PDF lines put into reading order. Some PDF producers (e.g. browsers)
 * give Arabic lines in visual order (words reversed); others (Word, LibreOffice)
 * give reading order. We decide per document by counting familiar word pairs in
 * both directions, and reverse only when that reads clearly better.
 * (Import does its own line-by-line repair.)
 */
export function prepareForAnalysis(text: string, fileType: "pdf" | "docx"): string {
  const folded = text.normalize("NFKC");
  if (fileType !== "pdf") return folded;
  const arabic = (folded.match(/[\u0621-\u064A]/g) ?? []).length;
  if (arabic < 20) return folded;
  const lines = folded.split("\n");
  // Three layouts seen in the wild: reading order (Word), words reversed (browsers),
  // and every character reversed (Canva). Characters are reversed before folding,
  // so ligature glyphs such as «ﷲ» or «ﻷ» stay whole.
  const candidates = [
    lines,
    lines.map((l) => visualToLogical(l)),
    text.split("\n").map((l) => reverseChars(l).normalize("NFKC")),
  ];
  let best = 0;
  let bestScore = orderScore(lines);
  for (let i = 1; i < candidates.length; i++) {
    const sc = orderScore(candidates[i]);
    if (sc > bestScore) { best = i; bestScore = sc; }
  }
  return best === 0 ? folded : candidates[best].join("\n");
}

const MIRROR: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "<": ">", ">": "<", "«": "»", "»": "«" };
const LTR_RUN = /[A-Za-z0-9][A-Za-z0-9@._+\-/%#&']*(?:[ ,]+[A-Za-z0-9][A-Za-z0-9@._+\-/%#&']*)*/g;

/** A line drawn character by character from right to left: reverse it, then put Latin/number runs back. */
function reverseChars(line: string): string {
  if (!/[\u0621-\u064A\uFB50-\uFDFF\uFE70-\uFEFC]/.test(line)) return line;
  // Canva draws shaped glyphs one by one, but runs of plain (unshaped) letters come out already in reading order.
  const units = line.match(/[\u0621-\u064A]+|[\s\S]/gu) ?? [];
  const rev = units.reverse().map((c) => MIRROR[c] ?? c).join("");
  return rev.replace(LTR_RUN, (run) => [...run].reverse().join("")).trim();
}

/** Common Arabic word pairs in reading order, as they appear in resumes. */
const ORDERED_PAIRS = [
  "الملخص المهني", "الخبرات العمليه", "الخبره العمليه", "الخبرات المهنيه", "المهارات التقنيه", "المهارات الشخصيه",
  "الدورات التدريبيه", "الشهادات المهنيه", "المملكه العربيه", "العربيه السعوديه", "حتي الان", "اللغه العربيه",
  "اللغه الانجليزيه", "القوايم الماليه", "خدمه العملاء", "اداره المشاريع", "الموارد البشريه", "جامعه الملك",
  "بكالوريوس في", "ماجستير في", "دبلوم في", "سنوات خبره", "بخبره في", "مسوول عن", "العمل ضمن", "ضمن فريق",
];
const LINE_START = /^(الملخص|الخبرات|الخبره|التعليم|المهارات|الشهادات|الدورات|اللغات|المشاريع|المؤهلات|الموهلات|بكالوريوس|ماجستير|اعداد|متابعه|اداره|تطوير|تنفيذ)(?=\s|$)/;

function orderScore(lines: string[]): number {
  const norm = lines.map((l) => l.normalize("NFKC").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").trim());
  const joined = norm.join("\n");
  let score = 0;
  for (const p of ORDERED_PAIRS) score += joined.split(p).length - 1;
  for (const l of norm) if (LINE_START.test(l)) score += 1;
  // The definite article starts words; when letters come out reversed it ends them instead.
  for (const w of joined.split(/\s+/)) {
    if (/^(?:[وفبلك])?ال[\u0621-\u064A]{2,}/.test(w)) score += 0.25;
    else if (/[\u0621-\u064A]{2,}لا(?:[وفبلك])?$/.test(w)) score -= 0.25;
  }
  return score;
}
