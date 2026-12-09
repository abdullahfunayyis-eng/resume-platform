import { describe, expect, it } from "vitest";
import { contentDisposition, exportFileName } from "./filename";

describe("exportFileName", () => {
  it("keeps Arabic names and strips unsafe characters", () => {
    const n = exportFileName("سيرتي", "عبدالله / ال سنان", "pdf");
    expect(n.utf8).toBe("عبدالله ال سنان.pdf");
    expect(n.ascii).toBe("resume.pdf");
  });
  it("builds an ASCII fallback for Latin names", () => {
    expect(exportFileName("CV", "Sara Ahmed", "docx").ascii).toBe("Sara-Ahmed.docx");
  });
  it("falls back to the title, then to 'resume'", () => {
    expect(exportFileName("My CV", "  ", "pdf").utf8).toBe("My CV.pdf");
    expect(exportFileName("", "", "pdf").utf8).toBe("resume.pdf");
  });
  it("encodes the header safely", () => {
    const h = contentDisposition(exportFileName("", "سارة \"x\"", "pdf"));
    expect(h).toContain("filename*=UTF-8''");
    expect(h).not.toContain('"x"');
  });
});
