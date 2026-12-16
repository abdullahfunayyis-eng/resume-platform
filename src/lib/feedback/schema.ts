/** Shared vocabulary and validation for customer feedback. Used by the public form, the server action and tests. */

export const SERVICE_RATINGS = [
  "speed",
  "quality",
  "staff",
  "reception",
  "punctuality",
  "procedures",
  "cleanliness",
] as const;
export type ServiceRating = (typeof SERVICE_RATINGS)[number];
/** Only cleanliness may be "not applicable". */
export const REQUIRED_RATINGS = SERVICE_RATINGS.filter((r) => r !== "cleanliness");

export const PRICE_PERCEPTION = ["very_good", "good", "high", "very_high"] as const;
export const YES_PARTLY_NO = ["yes", "partly", "no"] as const;
export const RECOMMEND = ["yes", "maybe", "no"] as const;
export const CUSTOMER_TYPES = ["individual", "company"] as const;
export const KINDS = ["complaint", "suggestion", "note", "praise"] as const;
export const TOPICS = ["price", "staff", "service_quality", "procedures", "cleanliness", "other"] as const;
export const STATUSES = ["new", "in_review", "in_progress", "resolved", "closed"] as const;
export const OPEN_STATUSES = ["new", "in_review", "in_progress"] as const;

export type FieldCode = "required" | "invalid" | "tooShort" | "tooLong" | "range" | "futureDate" | "oldDate" | "phone" | "contactNeeded";
export type FieldKey =
  | "customerName" | "customerPhone" | "customerType" | "visitDate" | "serviceType"
  | ServiceRating | "pricePerception" | "priceClear" | "priceFitsQuality" | "suggestedPrice"
  | "overallSatisfaction" | "recommend" | "likedMost"
  | "kind" | "topic" | "title" | "details" | "expectedResolution" | "wantsContact";

const digitsOnly = (s: string) => s.replace(/\D/g, "");

/** Trimmed text; empty becomes undefined. */
const text = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return s === "" ? undefined : s;
};

/** Stable reference for the customer: FB-YYMMDD-XXXXX (no ambiguous characters). */
const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function makeReference(date: Date, random: (n: number) => number): string {
  const yy = String(date.getUTCFullYear() % 100).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  let code = "";
  for (let i = 0; i < 5; i++) code += REF_ALPHABET[random(REF_ALPHABET.length)];
  return `FB-${yy}${mm}${dd}-${code}`;
}

export type FeedbackInput = {
  customer_name: string | null;
  customer_phone: string | null;
  customer_type: (typeof CUSTOMER_TYPES)[number];
  visit_date: string;
  service_type: string;
  ratings: Record<ServiceRating, number | null>;
  price_perception: (typeof PRICE_PERCEPTION)[number];
  price_clear: (typeof YES_PARTLY_NO)[number];
  price_fits_quality: (typeof YES_PARTLY_NO)[number];
  suggested_price: number | null;
  overall_satisfaction: number;
  recommend: (typeof RECOMMEND)[number];
  liked_most: string | null;
  kind: (typeof KINDS)[number];
  topic: (typeof TOPICS)[number] | null;
  title: string;
  details: string;
  expected_resolution: string | null;
  wants_contact: boolean;
};

export type ParseResult =
  | { ok: true; data: FeedbackInput }
  | { ok: false; fields: Partial<Record<FieldKey, FieldCode>> };

const isOneOf = <T extends readonly string[]>(list: T, v: string | undefined): v is T[number] =>
  !!v && (list as readonly string[]).includes(v);

const DAY_MS = 86_400_000;

/**
 * Validates the raw form. `today` is injectable for tests.
 * Returns field-level error codes so the form can show a message next to each field.
 */
export function parseFeedbackForm(form: FormData, today: Date = new Date()): ParseResult {
  const fields: Partial<Record<FieldKey, FieldCode>> = {};
  const get = (k: string) => text(form.get(k));

  // Section 1
  const customerName = get("customerName");
  if (customerName !== undefined && (customerName.length < 2 || customerName.length > 120)) fields.customerName = customerName.length < 2 ? "tooShort" : "tooLong";
  let phone = get("customerPhone");
  if (phone !== undefined) {
    const d = digitsOnly(phone);
    if (!/^[+0-9 ()-]{7,20}$/.test(phone) || d.length < 7 || d.length > 15) fields.customerPhone = "phone";
    phone = d;
  }
  const customerType = get("customerType");
  if (!isOneOf(CUSTOMER_TYPES, customerType)) fields.customerType = "required";
  const visit = get("visitDate");
  if (!visit || !/^\d{4}-\d{2}-\d{2}$/.test(visit) || Number.isNaN(Date.parse(visit))) {
    fields.visitDate = "required";
  } else {
    const t = Date.parse(visit);
    const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
    if (t > todayUtc + DAY_MS) fields.visitDate = "futureDate";
    else if (t < todayUtc - 3 * 365 * DAY_MS) fields.visitDate = "oldDate";
  }
  const serviceType = get("serviceType");
  if (!serviceType) fields.serviceType = "required";
  else if (serviceType.length < 2 || serviceType.length > 120) fields.serviceType = serviceType.length < 2 ? "tooShort" : "tooLong";

  // Section 2: stars
  const ratings = {} as Record<ServiceRating, number | null>;
  for (const r of SERVICE_RATINGS) {
    const raw = get(`rate_${r}`);
    const n = raw === undefined ? NaN : Number(raw);
    if (raw === undefined && r === "cleanliness") {
      ratings[r] = null;
    } else if (!Number.isInteger(n)) {
      fields[r] = "required";
      ratings[r] = null;
    } else if (n < 1 || n > 5) {
      fields[r] = "range";
      ratings[r] = null;
    } else {
      ratings[r] = n;
    }
  }

  // Section 3: prices
  const pricePerception = get("pricePerception");
  if (!isOneOf(PRICE_PERCEPTION, pricePerception)) fields.pricePerception = "required";
  const priceClear = get("priceClear");
  if (!isOneOf(YES_PARTLY_NO, priceClear)) fields.priceClear = "required";
  const priceFits = get("priceFitsQuality");
  if (!isOneOf(YES_PARTLY_NO, priceFits)) fields.priceFitsQuality = "required";
  let suggestedPrice: number | null = null;
  const sp = get("suggestedPrice");
  if (sp !== undefined) {
    const n = Number(sp);
    if (!Number.isFinite(n) || n < 0 || n > 10_000_000) fields.suggestedPrice = "range";
    else suggestedPrice = Math.round(n * 100) / 100;
  }

  // Section 4
  const sat = Number(get("overallSatisfaction") ?? NaN);
  if (!Number.isInteger(sat)) fields.overallSatisfaction = "required";
  else if (sat < 1 || sat > 5) fields.overallSatisfaction = "range";
  const recommend = get("recommend");
  if (!isOneOf(RECOMMEND, recommend)) fields.recommend = "required";
  const likedMost = get("likedMost");
  if (likedMost !== undefined && likedMost.length > 500) fields.likedMost = "tooLong";

  // Section 5
  const kind = get("kind");
  if (!isOneOf(KINDS, kind)) fields.kind = "required";
  let topic = get("topic");
  const topicNeeded = kind === "complaint" || kind === "suggestion";
  if (topicNeeded && !isOneOf(TOPICS, topic)) fields.topic = "required";
  if (!topicNeeded) topic = undefined;
  const title = get("title") ?? "";
  if (title.length < 3) fields.title = title ? "tooShort" : "required";
  else if (title.length > 150) fields.title = "tooLong";
  const details = get("details") ?? "";
  if (details.length < 10) fields.details = details ? "tooShort" : "required";
  else if (details.length > 2000) fields.details = "tooLong";
  const expected = get("expectedResolution");
  if (expected !== undefined && expected.length > 1000) fields.expectedResolution = "tooLong";
  const wantsContact = get("wantsContact") === "yes";
  if (wantsContact && !phone) fields.wantsContact = "contactNeeded";

  if (Object.keys(fields).length > 0) return { ok: false, fields };

  return {
    ok: true,
    data: {
      customer_name: customerName ?? null,
      customer_phone: phone || null,
      customer_type: customerType as FeedbackInput["customer_type"],
      visit_date: visit!,
      service_type: serviceType!,
      ratings,
      price_perception: pricePerception as FeedbackInput["price_perception"],
      price_clear: priceClear as FeedbackInput["price_clear"],
      price_fits_quality: priceFits as FeedbackInput["price_fits_quality"],
      suggested_price: suggestedPrice,
      overall_satisfaction: sat,
      recommend: recommend as FeedbackInput["recommend"],
      liked_most: likedMost ?? null,
      kind: kind as FeedbackInput["kind"],
      topic: (topic as FeedbackInput["topic"]) ?? null,
      title,
      details,
      expected_resolution: expected ?? null,
      wants_contact: wantsContact,
    },
  };
}

/** Average of the rated service items (cleanliness counted only when rated). */
export function serviceAverage(r: Partial<Record<ServiceRating, number | null>>): number | null {
  const vals = SERVICE_RATINGS.map((k) => r[k]).filter((v): v is number => typeof v === "number");
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}
