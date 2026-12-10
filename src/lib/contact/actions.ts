"use server";

import { z } from "zod";
import { defaultLocale, isLocale } from "@/i18n/config";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { allow, clientIp } from "@/lib/rate-limit";

export type ContactState = {
  status: "idle" | "error" | "success";
  error?: "invalid" | "unknown" | "rateLimited";
  fields?: Partial<Record<"name" | "email" | "subject" | "message", "required" | "invalidEmail" | "tooShort" | "tooLong">>;
  values?: Record<string, string>;
};

const schema = z.object({
  name: z.string().trim().min(2, { error: "required" }).max(120, { error: "tooLong" }),
  email: z.string().trim().max(254, { error: "tooLong" }).pipe(z.email({ error: "invalidEmail" })),
  subject: z.string().trim().max(150, { error: "tooLong" }).optional().default(""),
  message: z.string().trim().min(10, { error: "tooShort" }).max(5000, { error: "tooLong" }),
});

const MIN_FILL_MS = 2500; // bots submit instantly

export async function sendContactMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const lang = String(formData.get("lang") ?? "");
  const values = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    subject: String(formData.get("subject") ?? ""),
    message: String(formData.get("message") ?? ""),
  };

  // Spam traps: hidden honeypot field and minimum time on the form.
  const honeypot = String(formData.get("website") ?? "");
  const startedAt = Number(formData.get("startedAt") ?? 0);
  if (honeypot || !startedAt || Date.now() - startedAt < MIN_FILL_MS) return { status: "success" };

  const parsed = schema.safeParse(values);
  if (!parsed.success) {
    const fields: ContactState["fields"] = {};
    for (const i of parsed.error.issues) {
      const k = i.path[0] as keyof NonNullable<ContactState["fields"]>;
      if (!fields[k]) fields[k] = (i.message as never) || "required";
    }
    return { status: "error", error: "invalid", fields, values };
  }

  if (!allow("contact-ip", await clientIp(), 5, 3_600_000)) return { status: "error", error: "rateLimited", values };
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase.from("contact_messages").insert({
    user_id: user?.id ?? null,
    name: parsed.data.name,
    email: parsed.data.email.toLowerCase(),
    subject: parsed.data.subject || null,
    message: parsed.data.message,
    locale: isLocale(lang) ? lang : defaultLocale,
  });
  if (error) return { status: "error", error: "unknown", values };
  return { status: "success" };
}
