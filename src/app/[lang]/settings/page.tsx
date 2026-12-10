import type { Metadata } from "next";
import Link from "next/link";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { changePassword, deleteAccount, signOutEverywhere, updateProfile } from "@/lib/account/actions";
import { getAssistantStatus, setAiConsent } from "@/lib/assistant/actions";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { AiConsentToggle, DeleteAccountForm, PasswordForm, ProfileForm } from "@/components/settings/settings-forms";

export async function generateMetadata({ params }: PageProps<"/[lang]/settings">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).settings.title, robots: { index: false } };
}

const card = "rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6";

export default async function SettingsPage({ params }: PageProps<"/[lang]/settings">) {
  const { lang, dict } = await resolveLang(params);
  const user = await requireUser(lang, "/settings");
  const t = dict.settings;
  const supabase = await createClient();
  const [{ data: profile }, ai] = await Promise.all([supabase.from("profiles").select("full_name, preferred_locale").eq("id", user.id).maybeSingle(), getAssistantStatus()]);

  return (
    <>
      <AppHeader lang={lang} dict={dict} />
      <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 py-8">
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{t.title}</h1>

        <section className={card} aria-labelledby="s-profile">
          <h2 id="s-profile" className="mb-4 text-lg font-bold text-navy-900">{t.profile.title}</h2>
          <ProfileForm lang={lang} t={t} action={updateProfile} fullName={profile?.full_name ?? user.fullName ?? ""} email={user.email ?? ""} locale={(profile?.preferred_locale as Locale) ?? lang} />
        </section>

        <section className={card} aria-labelledby="s-password">
          <h2 id="s-password" className="mb-4 text-lg font-bold text-navy-900">{t.password.title}</h2>
          <PasswordForm lang={lang} t={t} action={changePassword} />
        </section>

        <section className={card} aria-labelledby="s-sessions">
          <h2 id="s-sessions" className="text-lg font-bold text-navy-900">{t.sessions.title}</h2>
          <p className="mt-1 text-sm text-muted">{t.sessions.text}</p>
          <form action={signOutEverywhere} className="mt-4">
            <input type="hidden" name="lang" value={lang} />
            <button type="submit" className="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-navy-900 hover:bg-surface">{t.sessions.button}</button>
          </form>
        </section>

        <section className={card} aria-labelledby="s-privacy">
          <h2 id="s-privacy" className="text-lg font-bold text-navy-900">{t.privacy.title}</h2>
          <h3 className="mt-4 font-semibold text-navy-900">{t.privacy.aiTitle}</h3>
          <p className="mt-1 text-sm text-muted">{ai.provider ? t.privacy.aiOn : t.privacy.aiOff}</p>
          {ai.provider && (
            <div className="mt-2">
              <AiConsentToggle t={t} initial={ai.consent} setConsent={setAiConsent} labels={{ on: dict.assistant.consentOn, off: dict.assistant.consentOff }} />
            </div>
          )}
          <p className="mt-2 text-sm text-navy-800">🔒 {t.privacy.training}</p>
          <h3 className="mt-5 font-semibold text-navy-900">{t.privacy.exportTitle}</h3>
          <p className="mt-1 text-sm text-muted">{t.privacy.exportText}</p>
          <a href="/api/account/export" download className="mt-3 inline-block rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white">↓ {t.privacy.exportButton}</a>
          <p className="mt-4 text-sm"><Link href={`/${lang}/privacy`} className="font-medium text-brand-700 hover:underline">{t.privacy.policy}</Link></p>
        </section>

        <section className={`${card} border-red-200`} aria-labelledby="s-delete">
          <h2 id="s-delete" className="text-lg font-bold text-red-800">{t.delete.title}</h2>
          <p className="mb-4 mt-1 text-sm text-navy-800">{t.delete.text}</p>
          <DeleteAccountForm lang={lang} t={t} action={deleteAccount} />
        </section>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
