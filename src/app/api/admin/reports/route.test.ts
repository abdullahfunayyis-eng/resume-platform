import { describe, expect, it, vi, beforeEach } from "vitest";
import { existsSync } from "node:fs";
import { NextRequest } from "next/server";
import { summarize, type FeedbackRow } from "@/lib/feedback/analytics";

const state = vi.hoisted(() => ({
  admin: null as null | { user: { id: string }; role: string },
  rows: [] as FeedbackRow[],
  logged: [] as Record<string, unknown>[],
}));

vi.mock("@/lib/admin/guard", () => ({ getAdminRole: async () => state.admin }));
vi.mock("@/lib/feedback/queries", () => ({ loadFeedbackRows: async () => state.rows }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({
      insert: (row: Record<string, unknown>) => {
        state.logged.push(row);
        return { then: (res: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(res) };
      },
    }),
  }),
}));

import { GET } from "./route";

const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";

const sample = (p: Partial<FeedbackRow>): FeedbackRow => ({
  id: Math.random().toString(36), reference: "FB-261216-AAAAA", created_at: "2026-12-15T10:00:00Z", visit_date: "2026-12-15",
  customer_type: "individual", service_type: "خدمة", rate_speed: 4, rate_quality: 3, rate_staff: 4, rate_reception: 4,
  rate_punctuality: 5, rate_procedures: 2, rate_cleanliness: null, price_perception: "high", price_clear: "partly",
  price_fits_quality: "no", suggested_price: null, overall_satisfaction: 2, recommend: "no", kind: "complaint", topic: "price",
  title: "السعر مرتفع", details: "تفاصيل كافية للشكوى هنا", status: "new", customer_name: "عميل تجريبي", customer_phone: "0500000000", ...p,
});

const call = (qs: string) => GET(new NextRequest(`http://localhost/api/admin/reports?${qs}`));

beforeEach(() => {
  state.admin = null;
  state.rows = [sample({}), sample({ reference: "FB-261216-BBBBB", kind: "praise", topic: null, overall_satisfaction: 5, title: "خدمة ممتازة" })];
  state.logged = [];
});

describe("report export route", () => {
  it("returns 403 to anyone who is not an admin (no report data is built)", async () => {
    const res = await call("type=weekly&format=xlsx&lang=ar");
    expect(res.status).toBe(403);
    expect(await res.text()).not.toContain("FB-261216");
  });

  it("rejects malformed requests before checking anything else", async () => {
    state.admin = { user: { id: "u1" }, role: "admin" };
    expect((await call("type=weekly&format=csv&lang=ar")).status).toBe(400);
    expect((await call("type=hacked&format=pdf&lang=ar")).status).toBe(400);
    expect((await call("type=weekly&format=pdf&lang=fr")).status).toBe(400);
    expect((await call("type=weekly&format=pdf&lang=ar&from=2026-12-16&to=2026-12-01")).status).toBe(400);
    expect((await call("type=weekly&format=pdf&lang=ar&from=2026-1-1")).status).toBe(400);
  });

  it("exports an Excel workbook for an admin and records the export without content", async () => {
    state.admin = { user: { id: "u1" }, role: "admin" };
    const res = await call("type=complaints&format=xlsx&lang=ar&from=2026-12-10&to=2026-12-16");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("spreadsheetml");
    expect(res.headers.get("content-disposition")).toContain("feedback-report-complaints-2026-12-10.xlsx");
    const body = Buffer.from(await res.arrayBuffer());
    expect(body.subarray(0, 2).toString()).toBe("PK");
    expect(state.logged[0]).toMatchObject({ user_id: "u1", action: "admin.report.exported", entity_type: "report" });
    // The audit row holds parameters only, never customer text.
    expect(JSON.stringify(state.logged[0])).not.toContain("السعر مرتفع");
    expect(JSON.stringify(state.logged[0])).not.toContain("عميل تجريبي");
  });

  it("exports a PDF for an admin (real Chromium render)", async () => {
    if (!existsSync(CHROME)) return; // Chromium not installed here
    process.env.CHROME_PATH = CHROME;
    state.admin = { user: { id: "u1" }, role: "super_admin" };
    const res = await call("type=weekly&format=pdf&lang=ar&from=2026-12-10&to=2026-12-16");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    const body = Buffer.from(await res.arrayBuffer());
    expect(body.subarray(0, 4).toString()).toBe("%PDF");
  }, 120_000);

  it("the summary numbers in a report match the rows they were built from", () => {
    const s = summarize(state.rows);
    expect(s.total).toBe(2);
    expect(s.kinds.complaint).toBe(1);
    expect(s.kinds.praise).toBe(1);
  });
});
