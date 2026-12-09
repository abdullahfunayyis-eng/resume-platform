import type { Metadata } from "next";
import { resolveLang } from "@/i18n/page-helpers";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/config";
import { requireUser } from "@/lib/auth/session";
import { signOut } from "@/lib/auth/actions";
import { SiteFooter } from "@/components/layout/site-footer";
import { FormAlert } from "@/components/auth/fields";

export async function generateMetadata({ params }: PageProps<"/[lang]/dashboard">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).dashboard.title, robots: { index: false } };
}

export default async function DashboardPage({ params, searchParams }: PageProps<"/[lang]/dashboard">) {
  const { lang, dict } = await resolveLang(params);
  const user = await requireUser(lang, "/dashboard");
  const sp = await searchParams;
  const t = dict.dashboard;

  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <span className="font-bold text-navy-900">{dict.meta.siteName}</span>
          <form action={signOut}>
            <input type="hidden" name="lang" value={lang} />
            <button
              type="submit"
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-navy-900 hover:bg-surface"
            >
              {t.signOut}
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        {sp.password === "updated" && (
          <div className="mb-6">
            <FormAlert tone="success">{t.passwordUpdated}</FormAlert>
          </div>
        )}
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">
          {user.fullName ? t.welcome.replace("{name}", user.fullName) : t.welcomeNoName}
        </h1>
        {user.email && (
          <p className="mt-2 text-sm text-muted">
            {t.signedInAs} <span dir="ltr">{user.email}</span>
          </p>
        )}
        <p className="mt-6 max-w-2xl leading-relaxed text-navy-800">{t.intro}</p>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
