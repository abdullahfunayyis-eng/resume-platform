import { indexText, normalizeText, containsPhrase, phraseStems } from "@/lib/ats/normalize";

/**
 * Instant, rule-based feedback on a practice answer. It checks structure and
 * delivery only — it can't judge whether the content is true or good, and it
 * says so in the UI. Works the same in Arabic and English.
 */
export type FeedbackCheck = "length_short" | "length_long" | "length_ok" | "situation" | "action" | "result" | "metric" | "my_role" | "on_topic" | "filler";
export type Feedback = { words: number; seconds: number; passed: FeedbackCheck[]; missing: FeedbackCheck[]; fillers: string[] };

const SITUATION = /(عندما|حين|كان|كانت|كنا|في عام|في شركه|خلال|لدى|when|while|at my|in my|during|we had|there was|the company)/i;
const ACTION = /(قمت|اعددت|طورت|نفذت|قدت|اقترحت|حللت|نظمت|تواصلت|راجعت|صممت|بنيت|ادرت|عملت علي|بادرت|i (?:led|built|created|prepared|developed|designed|analy[sz]ed|organi[sz]ed|proposed|managed|reviewed|contacted|decided|implemented|took|started|set up|wrote|trained))/i;
const RESULT = /(نتيجه|ادي|ادت|ساهم|نتج|خفض|خفضت|رفع|زياده|زاد|وفر|وفرت|تحسن|حققت|انخفض|ارتفع|result|led to|reduced|increased|saved|improved|achieved|cut|grew|so that|which meant|outcome)/i;
const WE = /(^|\s)(نحن|قمنا|عملنا|we|our team)(\s|$)/i;
const I = /(^|\s)(انا|قمت|عملت|اعددت|i)(\s|$)/i;
const FILLERS = ["يعني", "اممم", "امم", "ايش اسمه", "بصراحه", "um", "uh", "like", "basically", "you know", "actually"];

export function reviewAnswer(answer: string, opts: { star: boolean; keyword?: string; focusTerms?: string[] }): Feedback {
  const text = answer.trim();
  const norm = normalizeText(text);
  const words = text ? text.split(/\s+/).length : 0;
  // Spoken pace ≈ 130 words per minute (Arabic and English alike, roughly)
  const seconds = Math.round((words / 130) * 60);
  const passed: FeedbackCheck[] = [];
  const missing: FeedbackCheck[] = [];
  const check = (ok: boolean, c: FeedbackCheck) => (ok ? passed : missing).push(c);

  if (words < 40) missing.push("length_short");
  else if (words > 300) missing.push("length_long");
  else passed.push("length_ok");

  if (opts.star) {
    check(SITUATION.test(norm), "situation");
    check(ACTION.test(norm), "action");
    check(RESULT.test(norm), "result");
    check(/[\d٠-٩]/.test(text), "metric");
    if (WE.test(norm) && !I.test(norm)) missing.push("my_role");
  }
  const topic = opts.keyword ? [opts.keyword] : [];
  if (topic.length) {
    const idx = indexText(text);
    check(topic.some((k) => containsPhrase(idx, phraseStems(k))), "on_topic");
  }
  const fillers = FILLERS.filter((w) => new RegExp(`(^|\\s)${normalizeText(w)}(\\s|$)`).test(norm));
  if (fillers.length) missing.push("filler");
  return { words, seconds, passed, missing, fillers };
}
