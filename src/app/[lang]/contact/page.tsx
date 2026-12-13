import type { Metadata } from "next";
import { pageAlternates } from "@/lib/seo";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { isSupabaseConfigured } from "@/lib/env";
import { AuthShell } from "@/components/auth/auth-shell";
import { ContactForm } from "@/components/contact/contact-form";
import { FormAlert } from "@/components/auth/fields";

export async function generateMetadata({ params }: PageProps<"/[lang]/contact">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = (await getDictionary(lang)).contact;
  return { title: t.title, description: t.subtitle, alternates: pageAlternates(lang, "/contact") };
}

export default async function ContactPage({ params }: PageProps<"/[lang]/contact">) {
  const { lang, dict } = await resolveLang(params);
  return (
    <AuthShell lang={lang} dict={dict} title={dict.contact.title} subtitle={dict.contact.subtitle}>
      {isSupabaseConfigured() ? (
        <ContactForm lang={lang} t={dict.contact} />
      ) : (
        <FormAlert tone="info">{dict.auth.notConfigured}</FormAlert>
      )}
    </AuthShell>
  );
}
