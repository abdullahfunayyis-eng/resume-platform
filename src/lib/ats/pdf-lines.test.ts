import { describe, expect, it } from "vitest";
import { lacksLineBreaks, linesFromItems } from "./pdf-lines";
import { prepareForAnalysis } from "./extract";

describe("PDF line rebuilding", () => {
  it("groups items by baseline, top to bottom, left to right", () => {
    const items = [
      { str: "Accountant", x: 50, y: 700, width: 60, fontSize: 12 },
      { str: "Salem", x: 50, y: 720, width: 30, fontSize: 12 },
      { str: "Alotaibi", x: 85, y: 720.6, width: 40, fontSize: 12 },
      { str: "Riyadh", x: 115, y: 700, width: 30, fontSize: 12 },
    ];
    expect(linesFromItems(items)).toBe("Salem Alotaibi\nAccountant Riyadh");
  });

  it("joins glyph fragments without adding spaces", () => {
    expect(linesFromItems([{ str: "Ex", x: 10, y: 100, width: 12, fontSize: 10 }, { str: "cel", x: 22, y: 100, width: 15, fontSize: 10 }])).toBe("Excel");
  });

  it("spots text that came out as one long run", () => {
    expect(lacksLineBreaks("كلمة ".repeat(200))).toBe(true);
    expect(lacksLineBreaks(Array.from({ length: 30 }, (_, i) => `سطر رقم ${i} في السيرة الذاتية`).join("\n"))).toBe(false);
  });
});

describe("prepareForAnalysis", () => {
  const logical = "سالم العتيبي\nالملخص المهني\nمحاسب بخبرة في القوائم المالية\nالخبرات العملية\nمحاسب — شركة الأفق\n03/2021 – حتى الآن";
  const visual = "العتيبي سالم\nالمهني الملخص\nالمالية القوائم في بخبرة محاسب\nالعملية الخبرات\nالأفق شركة — محاسب\nالآن حتى – 03/2021";

  it("puts visual-order Arabic (browser PDFs) back into reading order", () => {
    const out = prepareForAnalysis(visual, "pdf");
    expect(out).toContain("الملخص المهني");
    expect(out).toContain("الخبرات العملية");
    expect(out.split("\n")[0]).toBe("سالم العتيبي");
  });

  it("leaves reading-order Arabic (Word/LibreOffice PDFs) alone", () => {
    expect(prepareForAnalysis(logical, "pdf")).toBe(logical);
  });

  it("reverses lines drawn character by character (Canva), keeping ligatures and plain-letter runs whole", () => {
    // Made-up text. Shaped glyphs come out in drawing order; the plain run «را» is already in reading order.
    const logicalGlyphs = ["\uFE8E\uFEDF\uFEE4\uFEE0\uFEA8\uFEBA \uFE8E\uFEDF\uFEE4\uFEEC\uFEE8\uFEF2", "\uFEE3\uFEEC\uFE8E" + "را" + "\uFE97\uFEF2 \uFEFB \uFE97\uFEA4\uFEBC\uFEF0", "\uFEA7\uFEA0\uFEF4\uFEA8 \u0627\uFEDF\uFEE8\uFEA4\uFEEE"];
    const drawn = logicalGlyphs.map((l) => (l.match(/[\u0621-\u064A]+|[\s\S]/gu) ?? []).reverse().join(""));
    const out = prepareForAnalysis(drawn.join("\n") + "\nfirst.last@example.com\n0500000000", "pdf");
    expect(out).toContain("الملخص المهني");
    expect(out).toContain("مهاراتي لا تحصى");
  });

  it("folds presentation-form glyphs and never reorders Word files", () => {
    expect(prepareForAnalysis("ﺍﻟﻤﻠﺨﺺ", "pdf")).toBe("الملخص");
    expect(prepareForAnalysis(visual, "docx")).toBe(visual);
  });
});
