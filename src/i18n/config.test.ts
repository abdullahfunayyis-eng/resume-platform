import { describe, expect, it } from "vitest";
import { isLocale, matchLocale, switchLocalePath } from "./config";

describe("i18n config", () => {
  it("recognises supported locales only", () => {
    expect(isLocale("ar")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it("defaults to Arabic", () => {
    expect(matchLocale(null)).toBe("ar");
    expect(matchLocale("fr-FR,de;q=0.8")).toBe("ar");
  });

  it("respects Accept-Language quality order", () => {
    expect(matchLocale("en-US,en;q=0.9,ar;q=0.5")).toBe("en");
    expect(matchLocale("en;q=0.4,ar-SA;q=0.9")).toBe("ar");
  });

  it("switches the locale segment of a path", () => {
    expect(switchLocalePath("/ar/login", "en")).toBe("/en/login");
    expect(switchLocalePath("/en", "ar")).toBe("/ar");
    expect(switchLocalePath("/dashboard", "en")).toBe("/en/dashboard");
    expect(switchLocalePath("/", "en")).toBe("/en");
  });
});
