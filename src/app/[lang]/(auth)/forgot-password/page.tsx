import type { Metadata } from "next";
import Link from "next/link";
import { resolveLang } from "@/i18n/page-helpers";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/config";
import { isSupabaseConfigured } from "@/lib/env";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";
import { FormAlert } from "@/components/auth/fields";

export async function generateMetadata({ params }: PageProps<"/[lang]/forgot-password">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).auth.forgot.title, robots: { index: false } };
}

export default async function ForgotPasswordPage({ params }: PageProps<"/[lang]/forgot-password">) {
  const { lang, dict } = await resolveLang(params);
  const t = dict.auth;
  return (
    <AuthShell
      lang={lang}
      dict={dict}
      title={t.forgot.title}
      subtitle={t.forgot.subtitle}
      footer={
        <Link href={`/${lang}/login`} className="font-semibold text-brand-700 hover:underline">
          {t.forgot.back}
        </Link>
      }
    >
      {isSupabaseConfigured() ? <ForgotPasswordForm lang={lang} t={t} /> : <FormAlert tone="info">{t.notConfigured}</FormAlert>}
    </AuthShell>
  );
}
