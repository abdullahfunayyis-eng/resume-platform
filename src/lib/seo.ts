import type { Metadata } from "next";
import type { Locale } from "@/i18n/config";

/** Canonical + hreflang for a public page that exists in both languages under the same path. */
export function pageAlternates(lang: Locale, path: string): NonNullable<Metadata["alternates"]> {
  return {
    canonical: `/${lang}${path}`,
    languages: { ar: `/ar${path}`, en: `/en${path}`, "x-default": `/ar${path}` },
  };
}

/** Serialize JSON-LD safely for a <script> tag. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
