import type { Metadata } from "next";
import Link from "next/link";
import { resolveLang } from "@/i18n/page-helpers";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/config";
import { safeNextPath } from "@/lib/auth/validation";
import { isSupabaseConfigured } from "@/lib/env";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/auth-forms";
import { FormAlert } from "@/components/auth/fields";

export async function generateMetadata({ params }: PageProps<"/[lang]/login">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = (await getDictionary(lang)).auth.login;
  return { title: t.title, robots: { index: false } };
}

export default async function LoginPage({ params, searchParams }: PageProps<"/[lang]/login">) {
  const { lang, dict } = await resolveLang(params);
  const sp = await searchParams;
  const next = safeNextPath(sp.next, "");
  const t = dict.auth;
  return (
    <AuthShell
      lang={lang}
      dict={dict}
      title={t.login.title}
      subtitle={t.login.subtitle}
      footer={
        <>
          {t.login.noAccount}{" "}
          <Link href={`/${lang}/register`} className="font-semibold text-brand-700 hover:underline">
            {t.login.toRegister}
          </Link>
        </>
      }
    >
      {sp.signedOut === "all" && (
        <div className="mb-4">
          <FormAlert tone="success">{dict.settings.signedOutAll}</FormAlert>
        </div>
      )}
      {isSupabaseConfigured() ? (
        <LoginForm lang={lang} t={t} next={next || undefined} linkError={sp.error === "link"} />
      ) : (
        <FormAlert tone="info">{t.notConfigured}</FormAlert>
      )}
    </AuthShell>
  );
}
