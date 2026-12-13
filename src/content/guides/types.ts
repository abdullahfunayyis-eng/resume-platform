/** A block of guide content. Kept as data (not HTML) so it renders safely and consistently. */
export type Block =
  | { t: "p"; text: string }
  | { t: "ul"; items: string[] }
  | { t: "ol"; items: string[] }
  | { t: "tip"; text: string }
  | { t: "example"; title?: string; bad?: string; good: string };

export type Section = { id: string; heading: string; blocks: Block[] };

export type Guide = {
  slug: string;
  title: string;
  description: string;
  /** ISO date of the last substantive update. */
  updated: string;
  /** Unreviewed guides are noindex and left out of the sitemap until the site owner approves them. */
  reviewed: boolean;
  intro: string;
  sections: Section[];
  related: string[];
};

/** Rough reading time for Arabic text (≈180 words per minute). */
export function readMinutes(g: Guide): number {
  const text = [g.intro, ...g.sections.flatMap((s) => [s.heading, ...s.blocks.flatMap(blockText)])].join(" ");
  return Math.max(2, Math.round(text.split(/\s+/).length / 180));
}

export function blockText(b: Block): string[] {
  switch (b.t) {
    case "p":
    case "tip":
      return [b.text];
    case "ul":
    case "ol":
      return b.items;
    case "example":
      return [b.title ?? "", b.bad ?? "", b.good];
  }
}
