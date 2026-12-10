/**
 * Text normalisation for matching Arabic and English resumes against job ads.
 * Everything here is deterministic and explainable (no AI).
 */

const AR_DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;
const TATWEEL = /ـ/g;

/**
 * Repairs a known PDF-extraction defect: the lam-alef ligature (لأ لإ لآ)
 * comes out reversed, e.g. «اإلنجليزية» instead of «الإنجليزية».
 */
export function repairExtractedArabic(text: string): string {
  // «ا + أ/إ/آ + ل» never occurs in real words; it is a reversed «الأ/الإ/الآ».
  return text
    .replace(/ا([أإآ])ل/g, "ال$1")
    // «الا…» whose «لا» ligature came out reversed: «االدارة» → «الادارة» (never a real word start)
    .replace(/(^|[\s(«"'،,:;وبفك])اال/gu, "$1الا");
}

/** Unicode + Arabic orthographic normalisation, lowercase Latin, Western digits. */
export function normalizeText(text: string): string {
  return text
    .normalize("NFKC") // folds Arabic presentation forms (U+FB50–FEFF) to letters
    .replace(AR_DIACRITICS, "")
    .replace(TATWEEL, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .toLowerCase();
}

/** Splits into word tokens, keeping things like c++, c#, .net, node.js, power-bi. */
export function tokenize(normalized: string): string[] {
  const raw = normalized.match(/[\p{L}\p{N}][\p{L}\p{N}+#.\-]*/gu) ?? [];
  return raw
    .map((t) => t.replace(/[.\-]+$/g, ""))
    .map((t) => (t.endsWith("+") && !t.endsWith("++") ? t.slice(0, -1) : t))
    .filter((t) => t.length > 0);
}

const isArabic = (t: string) => /[؀-ۿ]/.test(t);

const AR_PREFIXES = ["وبال", "وال", "بال", "كال", "فال", "لل", "ال", "و", "ب", "ل"];
const AR_SUFFIXES = ["تها", "ات", "ون", "ين", "ان", "يه", "ها", "ه", "ي"];

/** Light stemmer: strips common prefixes/suffixes so «المحاسبين» ≈ «محاسب». */
export function stem(token: string): string {
  if (isArabic(token)) {
    let t = token;
    for (const p of AR_PREFIXES) {
      if (t.startsWith(p) && t.length - p.length >= 3) {
        t = t.slice(p.length);
        break;
      }
    }
    for (const s of AR_SUFFIXES) {
      if (t.endsWith(s) && t.length - s.length >= 3) {
        t = t.slice(0, -s.length);
        break;
      }
    }
    return t;
  }
  if (!/^[a-z]+$/.test(token) || token.length <= 3) return token;
  if (token.endsWith("ies") && token.length > 4) return token.slice(0, -3) + "y";
  for (const s of ["ations", "ation", "ments", "ment", "ings", "ing", "ers", "er", "ed", "es", "s"]) {
    if (token.endsWith(s) && token.length - s.length >= 3) return token.slice(0, -s.length);
  }
  return token;
}

export type Indexed = { stems: string[]; positions: Map<string, number[]> };

/** Normalises, tokenises and stems a text, indexing stem positions for phrase matching. */
export function indexText(text: string): Indexed {
  const stems = tokenize(normalizeText(text)).map(stem);
  const positions = new Map<string, number[]>();
  stems.forEach((s, i) => {
    const list = positions.get(s);
    if (list) list.push(i);
    else positions.set(s, [i]);
  });
  return { stems, positions };
}

export const phraseStems = (phrase: string) => tokenize(normalizeText(phrase)).map(stem);

/**
 * True when every stem of the phrase occurs within a small window, in ANY order
 * (PDF extraction can reverse Arabic word order inside a line).
 */
export function containsPhrase(idx: Indexed, stems: string[]): boolean {
  if (stems.length === 0) return false;
  const lists = stems.map((s) => idx.positions.get(s));
  if (lists.some((l) => !l)) return false;
  if (stems.length === 1) return true;
  const window = stems.length + 2;
  for (const start of lists[0]!) {
    if (lists.slice(1).every((l) => l!.some((p) => Math.abs(p - start) <= window))) return true;
  }
  return false;
}
