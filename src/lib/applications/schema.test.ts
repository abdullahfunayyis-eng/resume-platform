import { describe, expect, it } from "vitest";
import { applicationSchema, daysUntil, riyadhDate } from "./schema";

const base = { company: "وزارة الصحة", job_title: "مندوب مشتريات", job_url: "", location: "", status: "applied", applied_on: "", follow_up_on: "", next_step: "", notes: "", resume_id: "", cover_letter_id: "", analysis_id: "", job_description_id: "" };

describe("application form schema", () => {
  it("accepts a minimal application and turns blanks into null", () => {
    const r = applicationSchema.parse(base);
    expect(r).toMatchObject({ company: "وزارة الصحة", job_url: null, applied_on: null, resume_id: null, notes: null });
  });
  it("requires company and title", () => {
    const r = applicationSchema.safeParse({ ...base, company: " ", job_title: "" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.path[0]).sort()).toEqual(["company", "job_title"]);
  });
  it("accepts only http(s) links", () => {
    expect(applicationSchema.safeParse({ ...base, job_url: "https://jadarat.sa/job/1" }).success).toBe(true);
    expect(applicationSchema.safeParse({ ...base, job_url: "javascript:alert(1)" }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...base, job_url: "jadarat.sa" }).success).toBe(false);
  });
  it("validates dates, status and ids", () => {
    expect(applicationSchema.safeParse({ ...base, follow_up_on: "2026-13-40" }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...base, status: "hired" }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...base, resume_id: "not-a-uuid" }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...base, follow_up_on: "2026-12-20", resume_id: "0e3f5c1a-1b2c-4d5e-8f90-123456789abc" }).success).toBe(true);
  });
});

describe("follow-up dates (Riyadh time)", () => {
  // 21:30 UTC on 10 Dec is already 11 Dec in Riyadh (UTC+3)
  const now = new Date("2026-12-10T21:30:00Z");
  it("counts days from today in Riyadh", () => {
    expect(daysUntil("2026-12-11", now)).toBe(0);
    expect(daysUntil("2026-12-14", now)).toBe(3);
    expect(daysUntil("2026-12-09", now)).toBe(-2);
  });
});

describe("riyadhDate", () => {
  it("uses the Riyadh calendar day, not UTC", () => {
    // 21:30 UTC on 12 Dec = 00:30 on 13 Dec in Riyadh
    const late = new Date("2026-12-12T21:30:00Z");
    expect(riyadhDate(0, late)).toBe("2026-12-13");
    expect(riyadhDate(-1, late)).toBe("2026-12-12");
    expect(riyadhDate(3, late)).toBe("2026-12-16");
    expect(daysUntil(riyadhDate(3, late), late)).toBe(3);
  });
});
