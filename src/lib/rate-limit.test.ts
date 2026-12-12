import { describe, expect, it } from "vitest";
import { allow } from "./rate-limit";

describe("rate limiter", () => {
  it("allows up to the limit inside the window, then refuses", () => {
    const t = 1_000_000;
    expect([1, 2, 3].map((i) => allow("t1", "k", 3, 1000, t + i))).toEqual([true, true, true]);
    expect(allow("t1", "k", 3, 1000, t + 10)).toBe(false);
  });
  it("frees capacity as old hits leave the window", () => {
    const t = 2_000_000;
    allow("t2", "k", 1, 1000, t);
    expect(allow("t2", "k", 1, 1000, t + 999)).toBe(false);
    expect(allow("t2", "k", 1, 1000, t + 1001)).toBe(true);
  });
  it("keeps keys and buckets separate", () => {
    const t = 3_000_000;
    allow("t3", "a", 1, 1000, t);
    expect(allow("t3", "b", 1, 1000, t)).toBe(true);
    expect(allow("t3-other", "a", 1, 1000, t)).toBe(true);
    expect(allow("t3", "a", 1, 1000, t)).toBe(false);
  });
});
