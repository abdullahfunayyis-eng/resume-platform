import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { AdminContext, BootstrapIssue } from "@/lib/admin/guard";
import { AppHeader } from "@/components/layout/app-header";

export type AdminTab = "overview" | "users" | "messages" | "feedback" | "reports" | "admins" | "templates" | "system";
const TABS: { key: AdminTab; path: string }[] = [
  { key: "overview", path: "" },
  { key: "users", path: "/users" },
  { key: "messages", path: "/messages" },
  { key: "feedback", path: "/feedback" },
  { key: "reports", path: "/reports" },
  { key: "admins", path: "/admins" },
  { key: "templates", path: "/templates" },
  { key: "system", path: "/system" },
];

export function AdminShell({ lang, dict, ctx, active, badge, children }: { lang: Locale; dict: Dictionary; ctx: AdminContext; active: AdminTab; badge?: Partial<Record<AdminTab, number>>; children: ReactNode }) {
  const t = dict.adminPanel;
  return (
    <>
      <AppHeader lang={lang} dict={dict} />
      <div className="border-b border-line bg-navy-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <p className="font-bold">{t.title}</p>
          <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold">{t.badge[ctx.role]}</span>
        </div>
        <nav aria-label={t.title} className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4 pb-2 text-sm">
          {TABS.map((tab) => (
            <Link
              key={tab.key}
              href={`/${lang}/admin${tab.path}`}
              aria-current={active === tab.key ? "page" : undefined}
              className={`relative whitespace-nowrap rounded-lg px-3 py-1.5 font-medium ${active === tab.key ? "bg-white text-navy-900" : "text-white/85 hover:bg-white/10"}`}
            >
              {t.nav[tab.key]}
              {!!badge?.[tab.key] && <span className="ms-1.5 rounded-full bg-amber-400 px-1.5 text-xs font-bold text-navy-900">{badge[tab.key]}</span>}
            </Link>
          ))}
        </nav>
      </div>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {children}
        <p className="mt-10 text-xs text-muted">🔒 {t.privacy}</p>
      </main>
    </>
  );
}

export function SetupNotice({ lang, dict, issue }: { lang: Locale; dict: Dictionary; issue?: BootstrapIssue }) {
  const t = dict.adminPanel.setup;
  if (issue) {
    return (
      <>
        <AppHeader lang={lang} dict={dict} />
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
          <h1 className="text-2xl font-bold text-navy-900">{t.issueTitle}</h1>
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900" dir="auto">{t.issues[issue]}</p>
          <p className="mt-3 text-xs text-muted">{t.issueHint}</p>
        </main>
      </>
    );
  }
  return (
    <>
      <AppHeader lang={lang} dict={dict} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
        <h1 className="text-2xl font-bold text-navy-900">{t.title}</h1>
        <p className="mt-2 text-sm text-navy-800">{t.intro}</p>
        <ol className="mt-4 list-decimal space-y-3 ps-5 text-sm leading-relaxed text-navy-800">
          <li dir="auto">{t.step1}</li>
          <li dir="auto">{t.step2}</li>
          <li>{t.step3}</li>
        </ol>
        <p className="mt-4 rounded-lg bg-surface p-3 text-xs text-muted">{t.note}</p>
      </main>
    </>
  );
}
