import { afterEach, describe, expect, it, vi } from "vitest";
import { adsClient, adsConfig } from "./ads";
import { normalizeResumeInput } from "./ats/public-input";

afterEach(() => vi.unstubAllEnvs());

describe("adsConfig", () => {
  it("is off unless both IDs are valid", () => {
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_CLIENT", "");
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_SLOT", "");
    expect(adsConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_CLIENT", "ca-pub-1234567890123456");
    expect(adsConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_SLOT", "abc");
    expect(adsConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_SLOT", "1234567890");
    expect(adsConfig()).toEqual({ client: "ca-pub-1234567890123456", slot: "1234567890" });
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_CLIENT", "pub-1234567890123456\"><script>");
    expect(adsConfig()).toBeNull();
  });
});

describe("adsClient", () => {
  it("accepts a publisher ID alone (for site verification)", () => {
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_CLIENT", "ca-pub-1234567890123456");
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_SLOT", "");
    expect(adsClient()).toBe("ca-pub-1234567890123456");
    expect(adsConfig()).toBeNull();
  });
});

describe("normalizeResumeInput", () => {
  it("cleans pasted text", () => {
    expect(normalizeResumeInput("  سالم\r\n\r\n\r\n\r\nمحاسب \t\n\u0007خبرة  ")).toBe("سالم\n\nمحاسب\nخبرة");
  });
});
