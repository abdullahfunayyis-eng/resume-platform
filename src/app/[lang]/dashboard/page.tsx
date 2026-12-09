import type { Metadata } from "next";
import Link from "next/link";
import { resolveLang } from "@/i18n/page-helpers";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/config";
import { requireUser } from "@/lib/auth/session";
import { createResume } from "@/lib/resume/actions";
import { signOut } from "@/lib/auth/actions";
import { listResumes } from "@/lib/resume/queries";
import { formatDateTime } from "@/lib/format";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FormAlert } from "@/components/auth/fields";
import { buttonClasses } from "@/components/ui/button-link";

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
  const resumes = await listResumes();
  const last = resumes[0];

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="dashboard" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {sp.password === "updated" && (
          <div className="mb-6">
            <FormAlert tone="success">{t.passwordUpdated}</FormAlert>
          </div>
        )}
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">
          {user.fullName ? t.welcome.replace("{name}", user.fullName) : t.welcomeNoName}
        </h1>
        {user.email && (
          <p className="mt-1 text-sm text-muted">
            {t.signedInAs} <span dir="ltr">{user.email}</span>
          </p>
        )}
        <p className="mt-4 max-w-2xl leading-relaxed text-navy-800">{t.intro}</p>

        <div className="mt-6 flex flex-wrap gap-3">
          <form action={createResume}>
            <input type="hidden" name="lang" value={lang} />
            <button type="submit" className={buttonClasses("primary")}>+ {t.newResume}</button>
          </form>
          <Link href={`/${lang}/resumes`} className={buttonClasses("secondary")}>{t.myResumes}</Link>
          <Link href={`/${lang}/templates`} className={buttonClasses("secondary")}>{t.browseTemplates}</Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <p className="text-sm text-muted">{t.resumeCount}</p>
            <p className="mt-1 text-3xl font-bold text-navy-900">{resumes.length}</p>
          </div>
          <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <p className="text-sm text-muted">{t.lastEdited}</p>
            {last ? (
              <>
                <p className="mt-1 truncate font-semibold text-navy-900">{last.title}</p>
                <p className="text-xs text-muted">{formatDateTime(last.updated_at, lang)}</p>
                <Link href={`/${lang}/resumes/${last.id}/edit`} className="mt-2 inline-block text-sm font-semibold text-brand-700 hover:underline">
                  {t.continueEditing}
                </Link>
              </>
            ) : (
              <p className="mt-1 text-navy-800">{t.none}</p>
            )}
          </div>
        </div>

        {/* The header hides "log out" on small screens, so offer it here */}
        <form action={signOut} className="mt-10 sm:hidden">
          <input type="hidden" name="lang" value={lang} />
          <button type="submit" className="w-full rounded-lg border border-line px-4 py-3 text-sm font-semibold text-navy-900">
            {dict.app.signOut}
          </button>
        </form>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
