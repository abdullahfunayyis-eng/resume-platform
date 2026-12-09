import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ResumeDocument } from "@/components/resume/resume-document";
import { sampleResume } from "@/lib/resume/sample";
import { resumeDocSchema } from "@/lib/resume/schema";
import { renderStatic } from "./render-static";

const configs = [
  { accent: "#1e3a5f", headingStyle: "caps", density: "normal" },
  { accent: "#2f6fed", headingStyle: "bar", density: "compact" },
  { accent: "#0f1f3d", headingStyle: "underline", density: "relaxed" },
] as const;

describe("renderStatic matches react-dom/server", () => {
  for (const lang of ["ar", "en"] as const) {
    for (const config of configs) {
      it(`${lang} / ${config.headingStyle}`, () => {
        const el = <ResumeDocument doc={sampleResume[lang]} config={config} />;
        expect(renderStatic(el)).toBe(renderToStaticMarkup(el));
      });
    }
  }

  it("escapes hostile user text the same way", () => {
    const doc = resumeDocSchema.parse({
      ...sampleResume.en,
      professional_summary: `<script>alert("x")</script> & 'quotes'`,
      personal: { ...sampleResume.en.personal, full_name: '"><img src=x>' },
    });
    const el = <ResumeDocument doc={doc} config={configs[0]} />;
    const out = renderStatic(el);
    expect(out).toBe(renderToStaticMarkup(el));
    expect(out).not.toContain("<script>");
    expect(out).not.toContain("<img");
  });
});
