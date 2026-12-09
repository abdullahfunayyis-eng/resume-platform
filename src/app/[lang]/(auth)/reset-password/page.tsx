import type { Metadata } from "next";
import Link from "next/link";
import { resolveLang } from "@/i18n/page-helpers";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/config";
import { getCurrentUser } from "@/lib/auth/session";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { FormAlert } from "@/components/auth/fields";

export async function generateMetadata({ params }: PageProps<"/[lang]/reset-password">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).auth.reset.title, robots: { index: false } };
}

export default async function ResetPasswordPage({ params }: PageProps<"/[lang]/reset-password">) {
  const { lang, dict } = await resolveLang(params);
  const t = dict.auth;
  // The email link signs the user in via /auth/callback before landing here.
  const user = await getCurrentUser();
  return (
    <AuthShell lang={lang} dict={dict} title={t.reset.title} subtitle={user ? t.reset.subtitle : undefined}>
      {user ? (
        <ResetPasswordForm lang={lang} t={t} />
      ) : (
        <FormAlert tone="error">
          {t.reset.noSession}{" "}
          <Link href={`/${lang}/forgot-password`} className="font-semibold underline">
            {t.reset.requestNew}
          </Link>
        </FormAlert>
      )}
    </AuthShell>
  );
}
