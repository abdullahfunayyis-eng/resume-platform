/**
 * Rule-based rewriting of experience bullets. It only removes filler and
 * reorders wording ("Responsible for preparing" → "Prepared"); it never adds
 * a number, tool, result or claim. Suggestions for missing numbers are hints
 * for the user, not text we write.
 */

export type BulletNote = "add_metric" | "too_long" | "too_short";
export type BulletSuggestion = { original: string; suggestion: string; changed: boolean; notes: BulletNote[] };

const BULLET = /^\s*(?:[-–—•*·▪●◦]|\d{1,2}[.)-])\s*/;

/** Splits a free-text field into bullet lines (newlines, or «؛»/";" separated lists). */
export function splitBullets(text: string): string[] {
  const lines = text.split(/\r?\n/).map((l) => l.replace(BULLET, "").trim()).filter(Boolean);
  if (lines.length === 1 && /[؛;]/.test(lines[0]) && lines[0].length > 80) {
    return lines[0].split(/\s*[؛;]\s*/).map((l) => l.trim()).filter(Boolean);
  }
  return lines;
}

// ---------- Arabic ----------
const AR_FILLERS: [RegExp, string][] = [
  [/^(?:كنت\s+)?(?:ال)?مسؤول(?:ه|ة|اً|ا|ية|يه)?\s+عن\s+/u, ""],
  [/^(?:كنت\s+)?(?:أقوم|اقوم|قمت|القيام|يقوم|تقوم)\s+ب/u, ""],
  [/^(?:تم|يتم)\s+/u, ""],
  [/^(?:العمل|أعمل|اعمل|عملت)\s+على\s+/u, ""],
  [/^(?:من\s+)?(?:مهامي|المهام|الواجبات|مهام\s+العمل)\s*[:：-]?\s*/u, ""],
  [/^(?:ساعدت|المساعدة|المساعده|أساعد|اساعد)\s+(?:في|على)\s+/u, "المساهمة في "],
  [/^(?:شاركت|المشاركة|المشاركه|أشارك|اشارك)\s+في\s+/u, "المشاركة في "],
];

function rewriteArabic(line: string): string {
  let s = line;
  for (let pass = 0; pass < 2; pass++) for (const [re, rep] of AR_FILLERS) s = s.replace(re, rep);
  return s;
}

// ---------- English ----------
const PAST: Record<string, string> = {
  preparing: "Prepared", managing: "Managed", leading: "Led", developing: "Developed", handling: "Handled",
  coordinating: "Coordinated", maintaining: "Maintained", creating: "Created", analyzing: "Analyzed", analysing: "Analysed",
  reviewing: "Reviewed", conducting: "Conducted", performing: "Performed", organizing: "Organized", organising: "Organised",
  supervising: "Supervised", training: "Trained", ensuring: "Ensured", monitoring: "Monitored", processing: "Processed",
  reporting: "Reported", planning: "Planned", executing: "Executed", supporting: "Supported", assisting: "Assisted",
  building: "Built", designing: "Designed", implementing: "Implemented", delivering: "Delivered", improving: "Improved",
  overseeing: "Oversaw", writing: "Wrote", reconciling: "Reconciled", auditing: "Audited", recording: "Recorded",
  tracking: "Tracked", communicating: "Communicated", negotiating: "Negotiated", purchasing: "Purchased", sourcing: "Sourced",
  answering: "Answered", responding: "Responded", resolving: "Resolved", scheduling: "Scheduled", testing: "Tested",
  documenting: "Documented", updating: "Updated", compiling: "Compiled", calculating: "Calculated", issuing: "Issued",
  verifying: "Verified", checking: "Checked", following: "Followed up", collecting: "Collected", filing: "Filed",
  operating: "Operated", selling: "Sold", serving: "Served", teaching: "Taught", recruiting: "Recruited", onboarding: "Onboarded",
  administering: "Administered", running: "Ran", setting: "Set", making: "Made", providing: "Provided", producing: "Produced",
};

const EN_FILLERS: RegExp[] = [
  /^(?:i\s+(?:was|am)\s+)?(?:was\s+|am\s+)?(?:solely\s+)?responsible\s+for\s+/i,
  /^(?:duties|tasks|responsibilities)\s+(?:included|include)\s*:?\s*/i,
  /^(?:in\s+charge\s+of)\s+/i,
  /^tasked\s+with\s+/i,
  /^involved\s+in\s+/i,
];

function rewriteEnglish(line: string): string {
  let s = line;
  for (const re of EN_FILLERS) s = s.replace(re, "");
  s = s.replace(/^i\s+(?=[a-z])/i, ""); // "I prepared …" → "Prepared …"
  s = s.replace(/^helped\s+(?:to\s+)?/i, "Supported ");
  const m = /^([a-z]+ing)\b/i.exec(s);
  if (m && PAST[m[1].toLowerCase()]) s = PAST[m[1].toLowerCase()] + s.slice(m[1].length);
  return s;
}

const tidy = (s: string) =>
  s
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([،,.;؛:])/g, "$1")
    .replace(/[.。]+$/u, "")
    .trim();
const capitalise = (s: string) => (/^[a-z]/.test(s) ? s[0].toUpperCase() + s.slice(1) : s);

export function rewriteBullet(line: string, locale: "ar" | "en"): BulletSuggestion {
  const original = line.trim();
  const isArabic = /[؀-ۿ]/.test(original) && (locale === "ar" || !/[A-Za-z]{3}/.test(original.slice(0, 12)));
  const suggestion = capitalise(tidy(isArabic ? rewriteArabic(original) : rewriteEnglish(original))) || original;
  const notes: BulletNote[] = [];
  if (!/[\d٠-٩]/.test(original)) notes.push("add_metric");
  if (original.length > 220) notes.push("too_long");
  if (original.length < 15) notes.push("too_short");
  return { original, suggestion, changed: suggestion !== tidy(original), notes };
}

export function rewriteBullets(text: string, locale: "ar" | "en"): BulletSuggestion[] {
  return splitBullets(text).map((l) => rewriteBullet(l, locale));
}
