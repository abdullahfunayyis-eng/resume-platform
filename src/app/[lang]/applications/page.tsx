import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { listApplications } from "@/lib/applications/queries";
import { setApplicationStatus } from "@/lib/applications/actions";
import { ACTIVE, STATUSES } from "@/lib/applications/schema";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FormAlert } from "@/components/auth/fields";
import { buttonClasses } from "@/components/ui/button-link";
import { StatusSelect } from "@/components/applications/status-select";
import { DueLabel } from "@/components/applications/due-label";

export async function generateMetadata({ params }: PageProps<"/[lang]/applications">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).applications.title, robots: { index: false } };
}

export default async function ApplicationsPage({ params, searchParams }: PageProps<"/[lang]/applications">) {
  const { lang, dict } = await resolveLang(params);
  await requireUser(lang, "/applications");
  const t = dict.applications;
  const [all, sp] = await Promise.all([listApplications(), searchParams]);
  const filter = STATUSES.find((s) => s === sp.status) ?? null;
  const list = filter ? all.filter((a) => a.status === filter) : all;
  const counts = Object.fromEntries(STATUSES.map((s) => [s, all.filter((a) => a.status === s).length])) as Record<(typeof STATUSES)[number], number>;
  const active = all.filter((a) => ACTIVE.includes(a.status)).length;

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="applications" />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{t.title}</h1>
            <p className="mt-1 text-sm text-muted">{t.subtitle}</p>
          </div>
          <Link href={`/${lang}/applications/new`} className={buttonClasses("primary")}>+ {t.new}</Link>
        </div>
        {sp.saved === "1" && <div className="mt-4"><FormAlert tone="success">{t.saved}</FormAlert></div>}
        {sp.deleted === "1" && <div className="mt-4"><FormAlert tone="success">{t.deleted}</FormAlert></div>}

        {all.length === 0 ? (
          <p className="mt-8 rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-muted">{t.empty}</p>
        ) : (
          <>
            <p className="mt-5 text-sm text-navy-800">
              {t.summary.replace("{total}", String(all.length)).replace("{active}", String(active)).replace("{interview}", String(counts.interview))}
            </p>
            <nav aria-label={t.form.status} className="mt-3 flex gap-1.5 overflow-x-auto pb-1 text-sm">
              <Link href={`/${lang}/applications`} aria-current={!filter ? "true" : undefined} className={`whitespace-nowrap rounded-full px-3 py-1 ${!filter ? "bg-navy-900 text-white" : "border border-line bg-white"}`}>
                {dict.adminPanel.messages.all} ({all.length})
              </Link>
              {STATUSES.filter((s) => counts[s] > 0).map((s) => (
                <Link key={s} href={`/${lang}/applications?status=${s}`} aria-current={filter === s ? "true" : undefined} className={`whitespace-nowrap rounded-full px-3 py-1 ${filter === s ? "bg-navy-900 text-white" : "border border-line bg-white"}`}>
                  {t.status[s]} ({counts[s]})
                </Link>
              ))}
            </nav>
            <ul className="mt-4 space-y-3">
              {list.map((a) => (
                <li key={a.id} className="rounded-xl border border-line bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link href={`/${lang}/applications/${a.id}`} className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-navy-900 hover:text-brand-700" dir="auto">{a.job_title}</p>
                      <p className="truncate text-sm text-navy-800" dir="auto">{[a.company, a.location].filter(Boolean).join(" · ")}</p>
                    </Link>
                    <StatusSelect id={a.id} value={a.status} t={t} change={setApplicationStatus} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                    {a.applied_on && <span>{t.appliedOn}: <span dir="ltr">{a.applied_on}</span></span>}
                    {a.follow_up_on && ACTIVE.includes(a.status) && <DueLabel date={a.follow_up_on} t={t} />}
                  </div>
                  {a.next_step && <p className="mt-1.5 text-sm text-navy-800" dir="auto">→ {a.next_step}</p>}
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
