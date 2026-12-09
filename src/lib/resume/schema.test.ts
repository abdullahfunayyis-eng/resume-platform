import { describe, expect, it } from "vitest";
import { emptyDoc, isBlankEntry, move, normalizeSectionOrder, resumeDocSchema, SECTION_KEYS } from "./schema";
import { formatMonth, formatRange, toBullets } from "./labels";

describe("resumeDocSchema", () => {
  it("fills defaults for a new resume", () => {
    const d = emptyDoc("ar", "سيرتي");
    expect(d.section_order).toEqual([...SECTION_KEYS]);
    expect(d.experience).toEqual([]);
    expect(d.personal.full_name).toBe("");
  });

  it("converts month inputs to dates and strips unknown keys", () => {
    const d = resumeDocSchema.parse({
      title: "CV",
      locale: "en",
      experience: [{ company: "Acme", start_date: "2021-03", _key: "abc" }],
    });
    expect(d.experience[0].start_date).toBe("2021-03-01");
    expect("_key" in d.experience[0]).toBe(false);
  });

  it("rejects bad dates, years and locale", () => {
    expect(resumeDocSchema.safeParse({ title: "x", locale: "en", experience: [{ start_date: "March" }] }).success).toBe(false);
    expect(resumeDocSchema.safeParse({ title: "x", locale: "en", education: [{ graduation_year: "19" }] }).success).toBe(false);
    expect(resumeDocSchema.safeParse({ title: "x", locale: "fr" }).success).toBe(false);
    expect(resumeDocSchema.safeParse({ title: "x", locale: "en", years_of_experience: "99" }).success).toBe(false);
  });

  it("accepts numbers for years and keeps them as strings", () => {
    const d = resumeDocSchema.parse({ title: "x", locale: "en", years_of_experience: 5, education: [{ graduation_year: 2019 }] });
    expect(d.years_of_experience).toBe("5");
    expect(d.education[0].graduation_year).toBe("2019");
  });

  it("requires a title", () => {
    expect(resumeDocSchema.safeParse({ title: "  ", locale: "ar" }).success).toBe(false);
  });
});

describe("helpers", () => {
  it("normalizes section order", () => {
    expect(normalizeSectionOrder(["skills", "skills", "bogus", "summary"])).toEqual([
      "skills", "summary", "experience", "education", "certifications", "languages", "projects",
    ]);
  });

  it("moves items safely", () => {
    expect(move([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
    expect(move([1, 2, 3], 2, 3)).toEqual([1, 2, 3]);
    expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });

  it("detects blank entries", () => {
    expect(isBlankEntry({ company: " ", job_title: "", is_current: true })).toBe(true);
    expect(isBlankEntry({ name: "", category: "soft" })).toBe(true);
    expect(isBlankEntry({ company: "Acme", job_title: "" })).toBe(false);
  });

  it("formats dates and bullets", () => {
    expect(formatMonth("2021-03-01")).toBe("03/2021");
    expect(formatRange("2021-03-01", "", true, "Present")).toBe("03/2021 – Present");
    expect(formatRange("", "2022-01-01", false, "Present")).toBe("01/2022");
    expect(toBullets("- one\n• two\n\n three ")).toEqual(["one", "two", "three"]);
  });
});
