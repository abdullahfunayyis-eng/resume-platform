import { part1 } from "./part1";
import { part2 } from "./part2";
import { additions } from "./additions";
import type { Guide } from "./types";

export type { Guide, Block, Section } from "./types";
export { readMinutes } from "./types";

/** All guides (Arabic). Order = display order on the index page. */
export const GUIDES: Guide[] = [...part1, ...part2].map((g) => {
  const extra = additions[g.slug] ?? [];
  // extra sections go before each guide's closing section
  return extra.length ? { ...g, sections: [...g.sections.slice(0, -1), ...extra, ...g.sections.slice(-1)] } : g;
});

export function getGuide(slug: string): Guide | undefined {
  return GUIDES.find((g) => g.slug === slug);
}
