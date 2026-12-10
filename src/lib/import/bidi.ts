/**
 * PDF text extraction returns right-to-left lines in *visual* order: the words
 * of an Arabic line come out reversed («سنان ال عبدالله»). This puts a line
 * back into reading order: word groups are reversed, runs of Latin/number
 * words keep their own order, and neutral punctuation at word edges (brackets,
 * colons) is moved and mirrored to the correct side.
 */
/** Arabic LETTERS only (Arabic punctuation like «،» is neutral for ordering). */
const ARABIC = /[\u0621-\u063A\u0641-\u064A\u066E-\u06D3\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFC]/;
const LATIN_OR_DIGIT = /[A-Za-z0-9]/;
const MIRROR: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "<": ">", ">": "<", "«": "»", "»": "«" };
const ARABIC_PUNCT_ONLY = /^[،؛؟]+$/;

const mirror = (s: string) => [...s].reverse().map((c) => MIRROR[c] ?? c).join("");

function fixArabicToken(tok: string): string {
  const m = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u.exec(tok);
  if (!m) return tok;
  const [, pre, core, post] = m;
  if (!core) return tok;
  const movePre = pre && !ARABIC_PUNCT_ONLY.test(pre);
  const movePost = post && !ARABIC_PUNCT_ONLY.test(post);
  const newPre = (movePost ? mirror(post) : "") + (movePre ? "" : pre);
  const newPost = (movePost ? "" : post) + (movePre ? mirror(pre) : "");
  return newPre + core + newPost;
}

type Kind = "rtl" | "ltr" | "neutral";
const kindOf = (t: string): Kind => (ARABIC.test(t) ? "rtl" : LATIN_OR_DIGIT.test(t) ? "ltr" : "neutral");

export function visualToLogical(line: string): string {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return "";
  // Sentence-final punctuation of an RTL paragraph is drawn at the visual left: «.ERP» → «ERP.»
  let tail = "";
  const lead = /^([.,،:;!?؟]+)(?=\S)/.exec(tokens[0]);
  if (lead) {
    tail = lead[1];
    tokens[0] = tokens[0].slice(lead[1].length);
  }
  if (!tokens.some((t) => ARABIC.test(t))) return tokens.join(" ") + tail; // LTR-only line: already in order
  // Group consecutive LTR tokens (with neutrals between them) so "SAP S/4HANA" or "+966 5X" stay in order.
  const groups: string[][] = [];
  for (const t of tokens) {
    const k = kindOf(t);
    const last = groups[groups.length - 1];
    const lastKind = last ? kindOf(last.join(" ")) : null;
    if (k === "ltr" && last && lastKind === "ltr") last.push(t);
    else groups.push([t]);
  }
  return groups
    .reverse()
    .map((g) => (g.length === 1 && ARABIC.test(g[0]) ? fixArabicToken(g[0]) : g.join(" ")))
    .join(" ") + tail;
}
