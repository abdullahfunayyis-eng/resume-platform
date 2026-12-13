import { describe, expect, it } from "vitest";
import { GUIDES, getGuide, readMinutes } from "./index";
import { blockText } from "./types";

describe("guides", () => {
  it("has 10 guides with unique slugs", () => {
    expect(GUIDES).toHaveLength(10);
    expect(new Set(GUIDES.map((g) => g.slug)).size).toBe(10);
    for (const g of GUIDES) expect(g.slug).toMatch(/^[a-z0-9-]+$/);
  });

  it("every guide is complete and internally consistent", () => {
    for (const g of GUIDES) {
      expect(g.title.length, g.slug).toBeGreaterThan(20);
      expect(g.description.length, g.slug).toBeGreaterThan(80);
      expect(g.description.length, g.slug).toBeLessThan(220);
      expect(g.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(g.sections.length, g.slug).toBeGreaterThanOrEqual(4);
      expect(new Set(g.sections.map((s) => s.id)).size, g.slug).toBe(g.sections.length);
      for (const r of g.related) expect(getGuide(r), `${g.slug} → ${r}`).toBeDefined();
      expect(g.related).not.toContain(g.slug);
      for (const s of g.sections) for (const b of s.blocks) for (const t of blockText(b)) expect(t, `${g.slug}#${s.id}`).not.toMatch(/<|>|\{\{/);
    }
  });

  it("each guide is substantial (not thin content)", () => {
    for (const g of GUIDES) expect(readMinutes(g), g.slug).toBeGreaterThanOrEqual(3);
    for (const g of GUIDES) expect([g.intro, ...g.sections.flatMap((s) => [s.heading, ...s.blocks.flatMap(blockText)])].join(" ").split(/\s+/).length, g.slug).toBeGreaterThanOrEqual(450);
  });

  it("all guides are approved by the site owner", () => {
    expect(GUIDES.every((g) => g.reviewed === true)).toBe(true);
  });
});
