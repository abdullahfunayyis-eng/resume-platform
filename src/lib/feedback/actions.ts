"use server";

import { randomInt } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { allow, clientIp } from "@/lib/rate-limit";
import { makeReference, parseFeedbackForm, type FieldCode, type FieldKey } from "./schema";

export type FeedbackState =
  | { status: "idle" }
  | { status: "error"; error: "invalid" | "rateLimited" | "unavailable" | "unknown"; fields?: Partial<Record<FieldKey, FieldCode>>; values?: Record<string, string> }
  | { status: "success"; reference: string | null };

const MIN_FILL_MS = 3000; // bots submit instantly
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Public submission (no sign-in). Spam: honeypot + minimum fill time + per-IP limit.
 * Double submit: the form's client_token is unique in the database.
 */
export async function submitFeedback(_prev: FeedbackState, formData: FormData): Promise<FeedbackState> {
  const honeypot = String(formData.get("website") ?? "");
  const startedAt = Number(formData.get("startedAt") ?? 0);
  const token = String(formData.get("clientToken") ?? "");
  if (honeypot || !startedAt || Date.now() - startedAt < MIN_FILL_MS || !UUID.test(token)) {
    return { status: "success", reference: null }; // silently accepted for bots
  }

  // React clears uncontrolled fields after an action, so the entered values go back to the form.
  const values: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string" && k !== "website") values[k] = v;

  const parsed = parseFeedbackForm(formData);
  if (!parsed.ok) return { status: "error", error: "invalid", fields: parsed.fields, values };

  if (!allow("feedback-ip", await clientIp(), 10, 3_600_000)) return { status: "error", error: "rateLimited", values };

  const supabase = await createClient();
  const { data: branch } = await supabase
    .from("feedback_branches")
    .select("id")
    .eq("is_default", true)
    .eq("is_active", true)
    .maybeSingle();
  if (!branch) return { status: "error", error: "unavailable", values };

  const d = parsed.data;
  const base = {
    client_token: token,
    branch_id: branch.id,
    customer_name: d.customer_name,
    customer_phone: d.customer_phone,
    customer_type: d.customer_type,
    visit_date: d.visit_date,
    service_type: d.service_type,
    rate_speed: d.ratings.speed,
    rate_quality: d.ratings.quality,
    rate_staff: d.ratings.staff,
    rate_reception: d.ratings.reception,
    rate_punctuality: d.ratings.punctuality,
    rate_procedures: d.ratings.procedures,
    rate_cleanliness: d.ratings.cleanliness,
    price_perception: d.price_perception,
    price_clear: d.price_clear,
    price_fits_quality: d.price_fits_quality,
    suggested_price: d.suggested_price,
    overall_satisfaction: d.overall_satisfaction,
    recommend: d.recommend,
    liked_most: d.liked_most,
    kind: d.kind,
    topic: d.topic,
    title: d.title,
    details: d.details,
    expected_resolution: d.expected_resolution,
    wants_contact: d.wants_contact,
  };

  // A reference collision is extremely rare; retry with a new one.
  for (let attempt = 0; attempt < 3; attempt++) {
    const reference = makeReference(new Date(), (n) => randomInt(n));
    const { error } = await supabase.from("customer_feedback").insert({ ...base, reference });
    if (!error) return { status: "success", reference };
    if (error.code === "23505" && error.message.includes("client_token")) {
      // Same form sent twice: the first copy already stands.
      return { status: "success", reference: null };
    }
    if (error.code !== "23505") {
      console.error("feedback insert failed", error.code);
      return { status: "error", error: "unknown", values };
    }
  }
  return { status: "error", error: "unknown", values };
}
