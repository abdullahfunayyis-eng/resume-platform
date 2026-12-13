import type { Metadata } from "next";
import { pageAlternates } from "@/lib/seo";
import { isLocale, locales } from "@/i18n/config";
import { resolveLang } from "@/i18n/page-helpers";
import { terms } from "@/content/legal";
import { LegalPage } from "@/components/legal/legal-page";

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/terms">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: terms[lang].title, description: terms[lang].description, alternates: pageAlternates(lang, "/terms") };
}

export default async function TermsPage({ params }: PageProps<"/[lang]/terms">) {
  const { lang, dict } = await resolveLang(params);
  return <LegalPage lang={lang} dict={dict} doc={terms[lang]} />;
}
