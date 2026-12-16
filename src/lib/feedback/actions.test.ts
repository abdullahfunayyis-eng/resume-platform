import { beforeEach, describe, expect, it, vi } from "vitest";

// Replace only the network/database boundary. The guards under test (honeypot, timing,
// validation, rate limit, admin role) run exactly as in production.
const state = vi.hoisted(() => ({
  branch: { data: { id: "b0000000-0000-4000-8000-000000000001" } as unknown, error: null as unknown },
  inserts: [] as Record<string, unknown>[],
  insertResults: [] as { error: { code: string; message: string } | null }[],
  allowed: true,
  admin: null as null | { user: { id: string }; role: string },
  updates: [] as Record<string, unknown>[],
  updateResult: { data: { id: "x" } as unknown, error: null as unknown },
  notes: [] as Record<string, unknown>[],
  assignees: [{ user_id: "a0000000-0000-4000-8000-00000000000a", email: "admin@example.test" }],
}));

vi.mock("@/lib/rate-limit", () => ({
  allow: () => state.allowed,
  clientIp: async () => "203.0.113.7",
}));

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

vi.mock("@/lib/admin/guard", () => ({
  getAdminRole: async () => state.admin,
}));

/** Minimal chainable query builder that records writes and resolves to the configured result. */
function builder(table: string) {
  const o: Record<string, unknown> = {};
  const self = () => o;
  for (const m of ["select", "eq", "in", "gte", "lte", "or", "order", "limit", "select"]) o[m] = self;
  o.maybeSingle = async () => (table === "feedback_branches" ? state.branch : state.updateResult);
  o.insert = (row: Record<string, unknown>) => {
    if (table === "customer_feedback") state.inserts.push(row);
    if (table === "feedback_notes") state.notes.push(row);
    const result = table === "customer_feedback" ? state.insertResults.shift() ?? { error: null } : { error: null };
    return { then: (res: (v: unknown) => unknown) => Promise.resolve(result).then(res) };
  };
  o.update = (row: Record<string, unknown>) => {
    state.updates.push(row);
    return o;
  };
  return o;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (t: string) => builder(t),
    rpc: async () => ({ data: state.assignees, error: null }),
  }),
}));

import { submitFeedback, type FeedbackState } from "./actions";
import { updateFeedbackFollowUp, addFeedbackNote } from "./admin-actions";

const TOKEN = "11111111-1111-4111-8111-111111111111";

function form(extra: Record<string, string | undefined> = {}, startedAgoMs = 10_000) {
  const f = new FormData();
  const base: Record<string, string> = {
    startedAt: String(Date.now() - startedAgoMs),
    clientToken: TOKEN,
    customerType: "individual",
    visitDate: new Date().toISOString().slice(0, 10),
    serviceType: "خدمة تجريبية",
    rate_speed: "4", rate_quality: "4", rate_staff: "4", rate_reception: "4", rate_punctuality: "4", rate_procedures: "4",
    pricePerception: "good", priceClear: "yes", priceFitsQuality: "yes",
    overallSatisfaction: "4", recommend: "yes", kind: "praise",
    title: "شكراً لكم", details: "تعامل ممتاز من الاستقبال",
  };
  for (const [k, v] of Object.entries({ ...base, ...extra })) if (v !== undefined) f.set(k, v);
  return f;
}

const initial: FeedbackState = { status: "idle" };

beforeEach(() => {
  state.inserts = [];
  state.insertResults = [];
  state.allowed = true;
  state.admin = null;
  state.updates = [];
  state.notes = [];
  state.branch = { data: { id: "b0000000-0000-4000-8000-000000000001" }, error: null };
  state.updateResult = { data: { id: "x" }, error: null };
});

describe("public submission (customer, no sign-in)", () => {
  it("silently accepts a bot that fills the honeypot, without writing anything", async () => {
    const r = await submitFeedback(initial, form({ website: "http://spam.example" }));
    expect(r).toEqual({ status: "success", reference: null });
    expect(state.inserts).toHaveLength(0);
  });

  it("silently accepts a submission that arrives faster than a person can fill the form", async () => {
    const r = await submitFeedback(initial, form({}, 100));
    expect(r.status).toBe("success");
    expect(state.inserts).toHaveLength(0);
  });

  it("ignores a missing or malformed double-submit token", async () => {
    const r = await submitFeedback(initial, form({ clientToken: "not-a-uuid" }));
    expect(r.status).toBe("success");
    expect(state.inserts).toHaveLength(0);
  });

  it("returns field errors and keeps the entered values for an invalid form", async () => {
    const r = await submitFeedback(initial, form({ title: "", details: "" }));
    expect(r.status).toBe("error");
    if (r.status === "error") {
      expect(r.error).toBe("invalid");
      expect(r.fields?.title).toBe("required");
      expect(r.values?.serviceType).toBe("خدمة تجريبية");
    }
    expect(state.inserts).toHaveLength(0);
  });

  it("stores a valid evaluation with a reference and never sets admin-only fields", async () => {
    const r = await submitFeedback(initial, form());
    expect(r.status).toBe("success");
    if (r.status === "success") expect(r.reference).toMatch(/^FB-\d{6}-[A-HJ-NP-Z2-9]{5}$/);
    expect(state.inserts).toHaveLength(1);
    const row = state.inserts[0];
    expect(row.client_token).toBe(TOKEN);
    expect(row.status).toBeUndefined(); // database default 'new' applies
    expect(row.assignee_id).toBeUndefined();
    expect(row.action_taken).toBeUndefined();
  });

  it("treats a repeated submit of the same form as one record (no error shown to the customer)", async () => {
    state.insertResults = [{ error: { code: "23505", message: 'duplicate key value violates unique constraint "customer_feedback_client_token_key"' } }];
    const r = await submitFeedback(initial, form());
    expect(r).toEqual({ status: "success", reference: null });
  });

  it("retries with a new reference when a random reference collides", async () => {
    state.insertResults = [
      { error: { code: "23505", message: 'duplicate key value violates unique constraint "customer_feedback_reference_key"' } },
      { error: null },
    ];
    const r = await submitFeedback(initial, form());
    expect(r.status).toBe("success");
    expect(state.inserts).toHaveLength(2);
  });

  it("is rate limited per IP", async () => {
    state.allowed = false;
    const r = await submitFeedback(initial, form());
    expect(r.status === "error" && r.error).toBe("rateLimited");
    expect(state.inserts).toHaveLength(0);
  });

  it("reports unavailable when no active branch exists", async () => {
    state.branch = { data: null, error: null };
    const r = await submitFeedback(initial, form());
    expect(r.status === "error" && r.error).toBe("unavailable");
  });

  it("hides database error details from the customer", async () => {
    state.insertResults = [{ error: { code: "42501", message: "new row violates row-level security policy for table secret_internal" } }];
    const r = await submitFeedback(initial, form());
    expect(r.status === "error" && r.error).toBe("unknown");
    expect(JSON.stringify(r)).not.toContain("secret_internal");
  });
});

describe("admin follow-up actions", () => {
  const fd = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return f;
  };
  const ID = "c0000000-0000-4000-8000-0000000000c1";

  it("refuses follow-up changes from a visitor who is not an admin", async () => {
    const r = await updateFeedbackFollowUp(fd({ id: ID, status: "resolved" }));
    expect(r).toEqual({ ok: false, error: "forbidden" });
    expect(state.updates).toHaveLength(0);
  });

  it("rejects an unknown status or a malformed id before touching the database", async () => {
    state.admin = { user: { id: "u1" }, role: "admin" };
    expect(await updateFeedbackFollowUp(fd({ id: ID, status: "deleted" }))).toEqual({ ok: false, error: "invalid" });
    expect(await updateFeedbackFollowUp(fd({ id: "1; drop table", status: "new" }))).toEqual({ ok: false, error: "invalid" });
    expect(state.updates).toHaveLength(0);
  });

  it("updates status and clears the owner when none is chosen", async () => {
    state.admin = { user: { id: "u1" }, role: "moderator" };
    const r = await updateFeedbackFollowUp(fd({ id: ID, status: "in_progress", assigneeId: "", actionTaken: "  Called the customer  " }));
    expect(r).toEqual({ ok: true });
    expect(state.updates[0]).toEqual({ status: "in_progress", assignee_id: null, action_taken: "Called the customer" });
  });

  it("reports not found when the row is not visible to this admin", async () => {
    state.admin = { user: { id: "u1" }, role: "admin" };
    state.updateResult = { data: null, error: null };
    expect(await updateFeedbackFollowUp(fd({ id: ID, status: "closed" }))).toEqual({ ok: false, error: "not_found" });
  });

  it("only assigns a follow-up owner who is an admin", async () => {
    state.admin = { user: { id: "u1" }, role: "admin" };
    const stranger = "d0000000-0000-4000-8000-0000000000d1";
    const r = await updateFeedbackFollowUp(fd({ id: ID, status: "new", assigneeId: stranger }));
    expect(r).toEqual({ ok: false, error: "invalid" });
    expect(state.updates).toHaveLength(0);
  });

  it("accepts an admin as owner", async () => {
    state.admin = { user: { id: "u1" }, role: "admin" };
    const r = await updateFeedbackFollowUp(fd({ id: ID, status: "new", assigneeId: state.assignees[0].user_id }));
    expect(r).toEqual({ ok: true });
  });

  it("adds an internal note signed with the admin's own id", async () => {
    state.admin = { user: { id: "u1" }, role: "moderator" };
    const r = await addFeedbackNote(fd({ id: ID, body: "Called the branch" }));
    expect(r).toEqual({ ok: true });
    expect(state.notes[0]).toEqual({ feedback_id: ID, author_id: "u1", body: "Called the branch" });
  });

  it("refuses notes from visitors and rejects empty notes", async () => {
    expect(await addFeedbackNote(fd({ id: ID, body: "x" }))).toEqual({ ok: false, error: "forbidden" });
    state.admin = { user: { id: "u1" }, role: "admin" };
    expect(await addFeedbackNote(fd({ id: ID, body: "   " }))).toEqual({ ok: false, error: "invalid" });
  });
});
