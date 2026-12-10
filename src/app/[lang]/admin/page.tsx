import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireAdmin } from "@/lib/admin/guard";
import { countOpenMessages, getDaily, getEvents, getStats } from "@/lib/admin/queries";
import { AdminShell, SetupNotice } from "@/components/admin/admin-shell";

export async function generateMetadata({ params }: PageProps<"/[lang]/admin">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).adminPanel.title, robots: { index: false } };
}

const PERIODS = [7, 30, 90] as const;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

export default async function AdminOverview({ params, searchParams }: PageProps<"/[lang]/admin">) {
  const { lang, dict } = await resolveLang(params);
  const ctx = await requireAdmin(lang, "/admin");
  if (ctx === "setup" || "issue" in ctx) return <SetupNotice lang={lang} dict={dict} issue={ctx === "setup" ? undefined : ctx.issue} />;
  const t = dict.adminPanel;
  const sp = await searchParams;
  const days = PERIODS.find((p) => String(p) === sp.days) ?? 30;
  const [stats, daily, events, open] = await Promise.all([getStats(days), getDaily(days), getEvents(days), countOpenMessages()]);
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-SA-u-nu-latn" : "en-US");
  const cards = stats
    ? [
        { label: t.cards.users, value: stats.total_users, extra: stats.new_users },
        { label: t.cards.resumes, value: stats.total_resumes, extra: stats.new_resumes },
        { label: t.cards.analyses, value: stats.total_analyses, extra: stats.new_analyses },
        { label: t.cards.letters, value: stats.cover_letters },
        { label: t.cards.ai, value: stats.ai_requests },
        { label: t.cards.errors, value: stats.errors, warn: stats.errors > 0 },
      ]
    : [];
  const max = Math.max(1, ...daily.map((d) => Math.max(d.users, d.analyses)));

  return (
    <AdminShell lang={lang} dict={dict} ctx={ctx} active="overview" badge={{ messages: open }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">{t.nav.overview}</h1>
        <div role="group" aria-label={t.period} className="flex gap-1 rounded-lg border border-line bg-white p-1 text-sm">
          {PERIODS.map((p) => (
            <Link key={p} href={`/${lang}/admin?days=${p}`} aria-current={p === days ? "true" : undefined} className={`rounded-md px-3 py-1 ${p === days ? "bg-navy-900 text-white" : "text-navy-800 hover:bg-surface"}`}>
              {fill(t.days, { n: p })}
            </Link>
          ))}
        </div>
      </div>

      {open > 0 && (
        <Link href={`/${lang}/admin/messages`} className="mt-4 block rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          ✉ {fill(t.openMessages, { n: open })}
        </Link>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-6">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <p className="text-xs text-muted">{c.label}</p>
            <p className={`mt-1 text-2xl font-bold ${c.warn ? "text-red-700" : "text-navy-900"}`}>{nf.format(c.value)}</p>
            {c.extra !== undefined && <p className="mt-0.5 text-xs text-green-800">{fill(t.cards.new, { n: nf.format(c.extra) })}</p>}
          </div>
        ))}
      </div>

      <section className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-navy-900">{t.chartTitle}</h2>
          <div className="flex gap-4 text-xs text-muted">
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-brand-600" />{t.chartUsers}</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />{t.chartAnalyses}</span>
          </div>
        </div>
        <div dir="ltr" className="mt-4 flex h-40 items-end gap-[2px]" role="img" aria-label={t.chartTitle}>
          {daily.map((d) => (
            <div key={d.day} className="flex h-full min-w-0 flex-1 items-end gap-px" title={`${d.day}: ${d.users} / ${d.analyses}`}>
              <div className="flex-1 rounded-t-sm bg-brand-600" style={{ height: `${(d.users / max) * 100}%`, minHeight: d.users ? 2 : 0 }} />
              <div className="flex-1 rounded-t-sm bg-amber-400" style={{ height: `${(d.analyses / max) * 100}%`, minHeight: d.analyses ? 2 : 0 }} />
            </div>
          ))}
        </div>
        <div dir="ltr" className="mt-1 flex justify-between text-[10px] text-muted">
          <span>{daily[0]?.day}</span>
          <span>{daily[daily.length - 1]?.day}</span>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy-900">{t.eventsTitle}</h2>
        {events.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t.eventsEmpty}</p>
        ) : (
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-start text-xs text-muted">
                <th className="py-1 text-start font-medium">{t.event}</th>
                <th className="py-1 text-end font-medium">{t.count}</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.action} className="border-t border-line">
                  <td className="py-1.5">{t.events[e.action as keyof typeof t.events] ?? <span dir="ltr">{e.action}</span>}</td>
                  <td className="py-1.5 text-end font-semibold">{nf.format(e.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </AdminShell>
  );
}
