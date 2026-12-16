import { describe, expect, it } from "vitest";
import { makeReference, parseFeedbackForm, serviceAverage } from "./schema";
import { periodFor, recurringComplaintAlerts, recommendations, riyadhDate, summarize, type FeedbackRow } from "./analytics";

const TODAY = new Date("2026-12-16T09:00:00Z");

function validForm(extra: Record<string, string> = {}) {
  const f = new FormData();
  const base: Record<string, string> = {
    customerType: "individual",
    visitDate: "2026-12-15",
    serviceType: "خدمة تجريبية",
    rate_speed: "4", rate_quality: "5", rate_staff: "3", rate_reception: "4",
    rate_punctuality: "5", rate_procedures: "4",
    pricePerception: "good", priceClear: "partly", priceFitsQuality: "yes",
    overallSatisfaction: "4", recommend: "yes", kind: "praise",
    title: "شكراً لكم", details: "تعامل ممتاز من الاستقبال",
  };
  for (const [k, v] of Object.entries({ ...base, ...extra })) f.set(k, v);
  return f;
}

describe("feedback form validation", () => {
  it("accepts a complete praise submission and leaves cleanliness optional", () => {
    const r = parseFeedbackForm(validForm(), TODAY);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.ratings.cleanliness).toBeNull();
      expect(r.data.topic).toBeNull();
      expect(r.data.customer_phone).toBeNull();
    }
  });

  it("requires a topic for complaints and suggestions", () => {
    const r = parseFeedbackForm(validForm({ kind: "complaint" }), TODAY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fields.topic).toBe("required");
    const ok = parseFeedbackForm(validForm({ kind: "complaint", topic: "price" }), TODAY);
    expect(ok.ok).toBe(true);
  });

  it("rejects out-of-range stars and future visit dates", () => {
    const r = parseFeedbackForm(validForm({ rate_speed: "7", visitDate: "2026-12-30" }), TODAY);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.fields.speed).toBe("range");
      expect(r.fields.visitDate).toBe("futureDate");
    }
  });

  it("requires a phone number when the customer asks to be contacted", () => {
    const r = parseFeedbackForm(validForm({ wantsContact: "yes" }), TODAY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fields.wantsContact).toBe("contactNeeded");
    const ok = parseFeedbackForm(validForm({ wantsContact: "yes", customerPhone: "+966 50 123 4567" }), TODAY);
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.data.customer_phone).toBe("966501234567");
  });

  it("rejects malformed phone numbers", () => {
    const r = parseFeedbackForm(validForm({ customerPhone: "abc" }), TODAY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fields.customerPhone).toBe("phone");
  });

  it("builds references in the FB-YYMMDD-XXXXX format without ambiguous characters", () => {
    const ref = makeReference(new Date("2026-12-16T00:00:00Z"), (n) => n - 1);
    expect(ref).toMatch(/^FB-261216-[A-HJ-NP-Z2-9]{5}$/);
  });

  it("averages rated service items only", () => {
    expect(serviceAverage({ speed: 4, quality: 2, cleanliness: null })).toBe(3);
  });
});

function row(p: Partial<FeedbackRow>): FeedbackRow {
  return {
    id: Math.random().toString(), reference: "FB-261216-AAAAA", created_at: "2026-12-15T10:00:00Z",
    visit_date: "2026-12-15", customer_type: "individual", service_type: "x",
    rate_speed: 4, rate_quality: 4, rate_staff: 4, rate_reception: 4, rate_punctuality: 4, rate_procedures: 4,
    rate_cleanliness: null, price_perception: "good", price_clear: "yes", price_fits_quality: "yes",
    suggested_price: null, overall_satisfaction: 4, recommend: "yes", kind: "praise", topic: null,
    title: "t", details: "details here", status: "new", ...p,
  };
}

describe("analytics", () => {
  it("computes KPIs from real rows", () => {
    const rows = [
      row({ overall_satisfaction: 5, rate_speed: 5 }),
      row({ overall_satisfaction: 3, price_perception: "very_high", recommend: "no" }),
      row({ kind: "complaint", topic: "price", title: "السعر مرتفع", status: "new", price_perception: "high" }),
    ];
    const s = summarize(rows);
    expect(s.total).toBe(3);
    expect(s.avgSatisfaction).toBe(4);
    expect(s.kinds.complaint).toBe(1);
    expect(s.kinds.praise).toBe(2);
    expect(s.openComplaints).toBe(1);
    expect(s.pricePositivePct).toBeCloseTo(33.3, 1); // only one of three rows says good or very good
    expect(s.recommendYesPct).toBeCloseTo(66.7, 1);
  });

  it("alerts only when a topic repeats within the window", () => {
    const now = new Date("2026-12-16T09:00:00Z");
    const recent = (d: string) => row({ kind: "complaint", topic: "staff", created_at: d });
    const rows = [
      recent("2026-12-01T10:00:00Z"),
      recent("2026-12-05T10:00:00Z"),
      recent("2026-12-10T10:00:00Z"),
      row({ kind: "complaint", topic: "price", created_at: "2026-12-10T10:00:00Z" }),
      recent("2026-01-01T10:00:00Z"), // outside the 30-day window
    ];
    const alerts = recurringComplaintAlerts(rows, now, 30, 3);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ topic: "staff", count: 3 });
  });

  it("returns rule-based recommendations, and a no-data notice when empty", () => {
    expect(recommendations(summarize([]))).toEqual([{ code: "noData" }]);
    const codes = recommendations(summarize([row({ price_perception: "very_high", price_clear: "no", recommend: "no" })])).map((r) => r.code);
    expect(codes).toContain("priceReview");
    expect(codes).toContain("recommendLow");
  });

  it("builds period windows in Riyadh time", () => {
    // 23:30 UTC on 15 Dec is 02:30 on 16 Dec in Riyadh.
    expect(riyadhDate(new Date("2026-12-15T23:30:00Z"))).toBe("2026-12-16");
    expect(periodFor("weekly", TODAY)).toEqual({ from: "2026-12-10", to: "2026-12-16" });
    expect(periodFor("daily", TODAY)).toEqual({ from: "2026-12-16", to: "2026-12-16" });
    expect(periodFor("monthly", TODAY, { from: "2026-11-01", to: "2026-11-30" })).toEqual({ from: "2026-11-01", to: "2026-11-30" });
  });
});
