import { z } from "zod";

export const STATUSES = ["saved", "applied", "interview", "offer", "rejected", "withdrawn"] as const;
export type ApplicationStatus = (typeof STATUSES)[number];
/** Statuses that still need action (follow-ups are only shown for these). */
export const ACTIVE: ApplicationStatus[] = ["saved", "applied", "interview"];

const optUuid = z.union([z.literal(""), z.uuid()]).transform((v) => v || null);
const optDate = z.union([z.literal(""), z.iso.date()]).transform((v) => v || null);
const optText = (max: number) => z.string().trim().max(max).transform((v) => v || null);

export const applicationSchema = z.object({
  company: z.string().trim().min(1, { error: "required" }).max(150),
  job_title: z.string().trim().min(1, { error: "required" }).max(150),
  job_url: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || /^https?:\/\/[^\s]+\.[^\s]+/i.test(v), { error: "url" })
    .transform((v) => v || null),
  location: optText(120),
  status: z.enum(STATUSES),
  applied_on: optDate,
  follow_up_on: optDate,
  next_step: optText(200),
  notes: optText(5000),
  resume_id: optUuid,
  cover_letter_id: optUuid,
  analysis_id: optUuid,
  job_description_id: optUuid,
});
export type ApplicationInput = z.infer<typeof applicationSchema>;

/** Days from today (Riyadh) to a yyyy-mm-dd date; negative = overdue. */
/** Today's date in Riyadh as YYYY-MM-DD, shifted by `offsetDays`. */
export function riyadhDate(offsetDays = 0, now = new Date()): string {
  const day = new Date(now.getTime() + offsetDays * 86_400_000);
  return day.toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" });
}

export function daysUntil(date: string, today = new Date()): number {
  const t = new Date(today.toLocaleString("en-US", { timeZone: "Asia/Riyadh" }));
  const base = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate());
  const [y, m, d] = date.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - base) / 86_400_000);
}
