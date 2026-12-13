import type { Metadata } from "next";
import { pageAlternates } from "@/lib/seo";
import Link from "next/link";
import { resolveLang } from "@/i18n/page-helpers";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/config";
import { isSupabaseConfigured } from "@/lib/env";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/auth-forms";
import { FormAlert } from "@/components/auth/fields";

export async function generateMetadata({ params }: PageProps<"/[lang]/register">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = (await getDictionary(lang)).auth.register;
  return { title: t.title, description: t.subtitle, alternates: pageAlternates(lang, "/register") };
}

export default async function RegisterPage({ params }: PageProps<"/[lang]/register">) {
  const { lang, dict } = await resolveLang(params);
  const t = dict.auth;
  return (
    <AuthShell
      lang={lang}
      dict={dict}
      title={t.register.title}
      subtitle={t.register.subtitle}
      footer={
        <>
          {t.register.haveAccount}{" "}
          <Link href={`/${lang}/login`} className="font-semibold text-brand-700 hover:underline">
            {t.register.toLogin}
          </Link>
        </>
      }
    >
      {isSupabaseConfigured() ? <RegisterForm lang={lang} t={t} /> : <FormAlert tone="info">{t.notConfigured}</FormAlert>}
    </AuthShell>
  );
}
