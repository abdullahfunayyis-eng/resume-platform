import type { Metadata } from "next";
import { pageAlternates } from "@/lib/seo";
import { isLocale, locales } from "@/i18n/config";
import { resolveLang } from "@/i18n/page-helpers";
import { privacy } from "@/content/legal";
import { LegalPage } from "@/components/legal/legal-page";

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/privacy">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: privacy[lang].title, description: privacy[lang].description, alternates: pageAlternates(lang, "/privacy") };
}

export default async function PrivacyPage({ params }: PageProps<"/[lang]/privacy">) {
  const { lang, dict } = await resolveLang(params);
  return <LegalPage lang={lang} dict={dict} doc={privacy[lang]} />;
}
