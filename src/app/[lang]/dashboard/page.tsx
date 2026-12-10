import type { Metadata } from "next";
import Link from "next/link";
import { resolveLang } from "@/i18n/page-helpers";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/config";
import { requireUser } from "@/lib/auth/session";
import { getAdminRole } from "@/lib/admin/guard";
import { dueFollowUps } from "@/lib/applications/queries";
import { DueLabel } from "@/components/applications/due-label";
import { createResume } from "@/lib/resume/actions";
import { signOut } from "@/lib/auth/actions";
import { listResumes } from "@/lib/resume/queries";
import { listAnalyses } from "@/lib/ats/queries";
import { ScoreBadge } from "@/components/ats/score";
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
  const [resumes, reports, admin, due] = await Promise.all([listResumes(), listAnalyses(3), getAdminRole(), dueFollowUps()]);
  const last = resumes[0];

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="dashboard" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {admin && (
          <Link href={`/${lang}/admin`} className="mb-4 flex items-center justify-between rounded-xl bg-navy-900 px-4 py-3 text-sm font-semibold text-white">
            <span>🛡 {dict.adminPanel.title}</span>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs">{dict.adminPanel.badge[admin.role]}</span>
          </Link>
        )}
        {due.length > 0 && (
          <section className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-amber-900">⏰ {dict.applications.dueTitle}</h2>
              <Link href={`/${lang}/applications`} className="text-xs font-semibold text-amber-900 underline">{dict.applications.dueAll}</Link>
            </div>
            <ul className="mt-2 space-y-2">
              {due.map((a) => (
                <li key={a.id}>
                  <Link href={`/${lang}/applications/${a.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm">
                    <span className="min-w-0 truncate font-medium text-navy-900" dir="auto">{a.job_title} — {a.company}{a.next_step ? ` · ${a.next_step}` : ""}</span>
                    <DueLabel date={a.follow_up_on!} t={dict.applications} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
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
          <Link href={`/${lang}/ats`} className={buttonClasses("secondary")}>{t.atsCheck}</Link>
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

        <section className="mt-8">
          <h2 className="font-semibold text-navy-900">{t.recentReports}</h2>
          {reports.length === 0 ? (
            <p className="mt-2 text-sm text-muted">{t.noReports}</p>
          ) : (
            <ul className="mt-3 grid gap-2 sm:grid-cols-3">
              {reports.map((h) => (
                <li key={h.id}>
                  <Link href={`/${lang}/ats/${h.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-white p-3 hover:bg-surface">
                    <ScoreBadge score={h.score} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-navy-900" dir="auto">{h.job_title || h.company || dict.ats.report.job}</span>
                      <span className="block text-xs text-muted">{formatDateTime(h.created_at, lang)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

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
