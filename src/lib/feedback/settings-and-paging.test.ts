import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  admin: null as null | { user: { id: string }; role: string },
  rpcCalls: [] as { name: string; args: Record<string, unknown> }[],
  rpcError: null as null | { code: string; message: string },
  // paging simulation: the server returns at most `serverCap` rows per request
  total: 0,
  serverCap: 1000,
  failAt: -1,
  requests: [] as { from: number; to: number }[],
}));

vi.mock("@/lib/admin/guard", () => ({ getAdminRole: async () => state.admin }));
vi.mock("@/lib/rate-limit", () => ({ allow: () => true, clientIp: async () => "203.0.113.1" }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => {
      const chain: Record<string, unknown> = {};
      let range: [number, number] = [0, 999];
      for (const m of ["select", "gte", "lte", "order", "eq"]) chain[m] = () => chain;
      chain.range = (a: number, b: number) => {
        range = [a, b];
        return chain;
      };
      chain.maybeSingle = async () => ({ data: { complaint_alert_threshold: 4 }, error: null });
      chain.then = (res: (v: unknown) => unknown) => {
        state.requests.push({ from: range[0], to: range[1] });
        if (state.failAt >= 0 && range[0] >= state.failAt) return Promise.resolve({ data: null, error: { message: "boom" } }).then(res);
        const end = Math.min(range[1], state.total - 1, range[0] + state.serverCap - 1);
        const data = Array.from({ length: Math.max(0, end - range[0] + 1) }, (_, i) => ({
          id: `row-${range[0] + i}`, created_at: "2026-12-01T10:00:00Z", kind: "praise", topic: null, title: "t", details: "details here", status: "new",
        }));
        return Promise.resolve({ data, error: null }).then(res);
      };
      return chain;
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      state.rpcCalls.push({ name, args });
      return { data: null, error: state.rpcError };
    },
  }),
}));

import { loadFeedbackRows, getAlertThreshold } from "./queries";
import { setAlertThreshold } from "./admin-actions";
import { periodFor, recurringComplaintAlerts, riyadhDate, type FeedbackRow } from "./analytics";
import { buildReport } from "./report";
import ar from "@/i18n/dictionaries/ar.json";

beforeEach(() => {
  state.admin = null;
  state.rpcCalls = [];
  state.rpcError = null;
  state.total = 0;
  state.serverCap = 1000;
  state.failAt = -1;
  state.requests = [];
});

describe("loading every record (no silent cap)", () => {
  it("loads all pages when the server returns the requested 1000 rows at a time", async () => {
    state.total = 2_500;
    const rows = await loadFeedbackRows("2025-12-17", "2026-12-16");
    expect(rows).toHaveLength(2_500);
    expect(new Set(rows.map((r) => r.id)).size).toBe(2_500); // no duplicates, nothing skipped
  });

  it("does not skip rows when the server caps pages below the requested size", async () => {
    state.total = 1_234;
    state.serverCap = 300;
    const rows = await loadFeedbackRows("2025-12-17", "2026-12-16");
    expect(rows).toHaveLength(1_234);
    expect(new Set(rows.map((r) => r.id)).size).toBe(1_234);
  });

  it("returns an empty list for an empty period", async () => {
    state.total = 0;
    expect(await loadFeedbackRows("2026-01-01", "2026-01-02")).toEqual([]);
  });

  it("throws on a failed page instead of returning partial data", async () => {
    state.total = 2_500;
    state.failAt = 1000;
    await expect(loadFeedbackRows("2025-12-17", "2026-12-16")).rejects.toThrow("feedback_rows_failed");
  });

  it("a report keeps every record it was built from", async () => {
    state.total = 1_500;
    const model = await buildReport("satisfaction", "ar", ar as never, { from: "2025-12-17", to: "2026-12-16" }, new Date("2026-12-16T09:00:00Z"));
    expect(model.records).toHaveLength(1_500);
    expect(model.from).toBe("2025-12-17");
    expect(model.to).toBe("2026-12-16");
  });
});

describe("report periods", () => {
  const now = new Date("2026-12-16T09:00:00Z");
  it("defaults to the last 12 months for the general reports", () => {
    expect(periodFor("satisfaction", now)).toEqual({ from: "2025-12-17", to: "2026-12-16" });
    expect(periodFor("complaints", now)).toEqual({ from: "2025-12-17", to: "2026-12-16" });
  });
  it("keeps the short windows for daily, weekly and monthly reports", () => {
    expect(periodFor("daily", now)).toEqual({ from: "2026-12-16", to: "2026-12-16" });
    expect(periodFor("weekly", now)).toEqual({ from: "2026-12-10", to: "2026-12-16" });
    expect(periodFor("monthly", now)).toEqual({ from: "2026-11-17", to: "2026-12-16" }); // 30 days inclusive
  });
  it("a custom range always wins", () => {
    expect(periodFor("satisfaction", now, { from: "2026-03-01", to: "2026-03-31" })).toEqual({ from: "2026-03-01", to: "2026-03-31" });
  });
  it("uses Riyadh calendar days", () => {
    expect(riyadhDate(new Date("2026-12-15T22:30:00Z"))).toBe("2026-12-16");
  });
});

describe("recurring-complaint threshold", () => {
  const complaint = (topic: FeedbackRow["topic"], created: string): FeedbackRow =>
    ({ id: created + topic, kind: "complaint", topic, created_at: created, title: "t", details: "details here", status: "new" }) as unknown as FeedbackRow;
  const now = new Date("2026-12-16T09:00:00Z");
  const rows = [1, 2, 3, 4].map((d) => complaint("price", `2026-12-0${d}T10:00:00Z`));

  it("uses the saved threshold, not a hard-coded one", async () => {
    expect(await getAlertThreshold()).toBe(4);
    expect(recurringComplaintAlerts(rows, now, 30, 4)).toHaveLength(1);
    expect(recurringComplaintAlerts(rows, now, 30, 5)).toHaveLength(0);
  });

  it("counts only the same topic, within 30 days", () => {
    const mixed = [complaint("price", "2026-12-01T10:00:00Z"), complaint("staff", "2026-12-02T10:00:00Z"), complaint("price", "2026-12-03T10:00:00Z"), complaint("price", "2026-09-01T10:00:00Z")];
    expect(recurringComplaintAlerts(mixed, now, 30, 3)).toEqual([]);
    expect(recurringComplaintAlerts(mixed, now, 30, 2)[0]).toMatchObject({ topic: "price", count: 2 });
  });
});

describe("changing the threshold (super admin only)", () => {
  const fd = (v: string) => {
    const f = new FormData();
    f.set("threshold", v);
    return f;
  };

  it("refuses visitors, admins and moderators without calling the database", async () => {
    for (const role of [undefined, "admin", "moderator"]) {
      state.admin = role ? { user: { id: "u1" }, role } : null;
      expect(await setAlertThreshold(fd("5"))).toEqual({ ok: false, error: "forbidden" });
    }
    expect(state.rpcCalls).toHaveLength(0);
  });

  it("rejects values outside 2 to 50 and non-numbers before the database", async () => {
    state.admin = { user: { id: "u1" }, role: "super_admin" };
    for (const v of ["1", "51", "2.5", "abc", ""]) {
      expect(await setAlertThreshold(fd(v))).toEqual({ ok: false, error: "invalid" });
    }
    expect(state.rpcCalls).toHaveLength(0);
  });

  it("a super admin saves through the audited database function", async () => {
    state.admin = { user: { id: "u1" }, role: "super_admin" };
    expect(await setAlertThreshold(fd("5"))).toEqual({ ok: true });
    expect(state.rpcCalls).toEqual([{ name: "feedback_set_alert_threshold", args: { p_value: 5 } }]);
  });

  it("maps database refusals to safe messages", async () => {
    state.admin = { user: { id: "u1" }, role: "super_admin" };
    state.rpcError = { code: "42501", message: "forbidden" };
    expect(await setAlertThreshold(fd("5"))).toEqual({ ok: false, error: "forbidden" });
    state.rpcError = { code: "XX000", message: "internal detail that must not leak" };
    const r = await setAlertThreshold(fd("5"));
    expect(r).toEqual({ ok: false, error: "unknown" });
    expect(JSON.stringify(r)).not.toContain("internal detail");
  });
});
