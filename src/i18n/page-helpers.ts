import "server-only";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";
import { getDictionary, type Dictionary } from "./get-dictionary";

/** Resolves and validates the [lang] param, returning the locale and its dictionary. */
export async function resolveLang(params: Promise<{ lang: string }>): Promise<{ lang: Locale; dict: Dictionary }> {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return { lang, dict: await getDictionary(lang) };
}
