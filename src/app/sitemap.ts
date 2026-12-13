import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { getSiteUrl } from "@/lib/env";
import { GUIDES } from "@/content/guides";

/** Public, indexable routes. Extend as public pages are added. */
const PUBLIC_PATHS = ["", "/ats-check", "/guides", "/templates", "/register", "/contact", "/privacy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  // Arabic-only guides; drafts stay out until reviewed.
  const guides = GUIDES.filter((g) => g.reviewed).map((g) => ({
    url: `${base}/ar/guides/${g.slug}`,
    lastModified: g.updated,
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));
  return [...pages(base), ...guides];
}

function pages(base: string): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.flatMap((path) =>
    locales.map((lang) => ({
      url: `${base}/${lang}${path}`,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : path === "/ats-check" ? 0.9 : 0.7,
      alternates: {
        languages: Object.fromEntries(locales.map((l) => [l, `${base}/${l}${path}`])),
      },
    })),
  );
}
