import type { Metadata } from "next";
import Image from "next/image";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { isSupabaseConfigured } from "@/lib/env";
import { getDefaultBranchName } from "@/lib/feedback/queries";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import { FormAlert } from "@/components/auth/fields";

export async function generateMetadata({ params }: PageProps<"/[lang]/feedback">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const d = (await getDictionary(lang)).feedback;
  // The form is for customers, not for search engines.
  return { title: d.title, description: d.subtitle, robots: { index: false, follow: false } };
}

export default async function FeedbackPage({ params }: PageProps<"/[lang]/feedback">) {
  const { lang, dict } = await resolveLang(params);
  const t = dict.feedback;
  const branchName = isSupabaseConfigured() ? await getDefaultBranchName(lang) : null;
  return (
    <>
      <SiteHeader lang={lang} dict={dict} />
      <main className="flex flex-1 items-start justify-center bg-surface px-4 py-10 sm:py-14">
        <div className="w-full max-w-2xl">
          <header className="mb-6">
            <Image src="/feedback/logo.png" alt={t.logoAlt} width={710} height={230} priority className="mb-5 h-14 w-auto" />
            <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{t.title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t.subtitle}</p>
          </header>
          {isSupabaseConfigured() ? (
            <FeedbackForm t={t} branchName={branchName} />
          ) : (
            <FormAlert tone="info">{dict.auth.notConfigured}</FormAlert>
          )}
        </div>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
