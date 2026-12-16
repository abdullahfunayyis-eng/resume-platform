import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireAdmin } from "@/lib/admin/guard";
import { getSiteUrl } from "@/lib/env";
import { loadFeedbackRows, listFeedbackTable, countOpenComplaints, getAlertThreshold, type FeedbackFilters } from "@/lib/feedback/queries";
import { recurringComplaintAlerts, riyadhDate, summarize, type FeedbackRow } from "@/lib/feedback/analytics";
import { KINDS, OPEN_STATUSES, STATUSES, TOPICS } from "@/lib/feedback/schema";
import { formatDateTime } from "@/lib/format";
import { AdminShell, SetupNotice } from "@/components/admin/admin-shell";
import { CopyLink } from "@/components/feedback/copy-link";
import { ColumnTrend, HBars, StackBar } from "@/components/feedback/charts";

export async function generateMetadata({ params }: PageProps<"/[lang]/admin/feedback">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).feedback.admin.table.title, robots: { index: false } };
}

const PERIODS = [30, 90, 365] as const;
const DAY = 86_400_000;
const pick = <T extends readonly string[]>(list: T, v: string | undefined) => ((list as readonly string[]).includes(v ?? "") ? v : undefined);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PRICE_COLORS = ["#15803d", "#84cc16", "#f59e0b", "#dc2626"];
const KIND_COLORS = ["#dc2626", "#2563eb", "#64748b", "#15803d"];

export default async function AdminFeedback({ params, searchParams }: PageProps<"/[lang]/admin/feedback">) {
  const { lang, dict } = await resolveLang(params);
  const ctx = await requireAdmin(lang, "/admin/feedback");
  if (ctx === "setup" || "issue" in ctx) return <SetupNotice lang={lang} dict={dict} issue={ctx === "setup" ? undefined : ctx.issue} />;
  const t = dict.feedback;
  const a = t.admin;
  const sp = await searchParams;
  const sv = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const days = PERIODS.find((p) => String(p) === sv("days")) ?? 30;
  const now = new Date();
  const to = riyadhDate(now);
  // Alerts always look at 30 days, so load at least that much.
  const loadFrom = riyadhDate(new Date(now.getTime() - Math.max(days, 30) * DAY));
  const periodFrom = riyadhDate(new Date(now.getTime() - (days - 1) * DAY));

  const filters: FeedbackFilters = {
    status: pick(STATUSES, sv("status")),
    kind: pick(KINDS, sv("kind")),
    topic: pick(TOPICS, sv("topic")),
    q: sv("q")?.slice(0, 80),
    from: sv("from") && DATE.test(sv("from")!) ? sv("from") : undefined,
    to: sv("to") && DATE.test(sv("to")!) ? sv("to") : undefined,
  };

  const [rows, table, openComplaints, threshold] = await Promise.all([
    loadFeedbackRows(loadFrom, to),
    listFeedbackTable(filters),
    countOpenComplaints(),
    getAlertThreshold(),
  ]);
  const periodRows: FeedbackRow[] = rows.filter((r) => riyadhDate(new Date(r.created_at)) >= periodFrom);
  const s = summarize(periodRows);
  const alerts = recurringComplaintAlerts(rows, now, 30, threshold);

  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-SA-u-nu-latn" : "en-US");
  const fmt = (n: number | null, digits = 1) => (n === null ? "—" : n.toFixed(digits));
  const kpis = [
    { label: a.kpi.total, value: nf.format(s.total) },
    { label: a.kpi.avgSatisfaction, value: fmt(s.avgSatisfaction), suffix: a.outOf5 },
    { label: a.kpi.avgService, value: fmt(s.avgService), suffix: a.outOf5 },
    { label: a.kpi.priceSatisfaction, value: `${s.pricePositivePct}%` },
    { label: a.kpi.complaints, value: nf.format(s.kinds.complaint) },
    { label: a.kpi.suggestions, value: nf.format(s.kinds.suggestion) },
    { label: a.kpi.praise, value: nf.format(s.kinds.praise) },
    { label: a.kpi.openComplaints, value: nf.format(openComplaints), warn: openComplaints > 0 },
  ];

  const ratingLabel = (k: string) => t.f.ratings[k as keyof typeof t.f.ratings];
  const url = `${getSiteUrl()}/${lang}/feedback`;
  const base = `/${lang}/admin/feedback`;
  const statusLabel = (v: string) => a.status[v as keyof typeof a.status] ?? v;
  const kindLabel = (v: string) => t.f.kinds[v as keyof typeof t.f.kinds];

  return (
    <AdminShell lang={lang} dict={dict} ctx={ctx} active="feedback" badge={{ feedback: openComplaints }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Image src="/feedback/logo.png" alt={t.logoAlt} width={710} height={230} className="h-10 w-auto" />
          <h1 className="text-2xl font-bold text-navy-900">{a.table.title}</h1>
        </div>
        <div role="group" aria-label={a.period} className="flex gap-1 rounded-lg border border-line bg-white p-1 text-sm">
          {PERIODS.map((p) => (
            <Link key={p} href={`${base}?days=${p}`} aria-current={p === days ? "true" : undefined} className={`rounded-md px-3 py-1 ${p === days ? "bg-navy-900 text-white" : "text-navy-800 hover:bg-surface"}`}>
              {a.days.replace("{n}", String(p))}
            </Link>
          ))}
        </div>
      </div>

      <p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm text-muted">
        <span>{a.thresholdNote.replace("{n}", String(threshold))}</span>
        <Link href={`${base}/settings`} className="font-semibold text-brand-700 hover:underline">{a.settingsLink}</Link>
      </p>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <CopyLink url={url} copy={a.copy} copied={a.copied} label={a.link} hint={a.linkHint} />
        </div>
        <Link href={url} target="_blank" className="flex items-center justify-center rounded-2xl border border-line bg-white p-4 text-sm font-semibold text-brand-700 shadow-sm hover:bg-brand-50">
          {a.open} ↗
        </Link>
      </div>

      {alerts.length > 0 ? (
        <div role="alert" className="mt-5 space-y-2">
          {alerts.map((al) => (
            <div key={al.topic} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              <p>
                <span className="font-bold">{a.alertTitle}: </span>
                {a.alertBody.replace("{n}", String(al.count)).replace("{topic}", t.f.topics[al.topic])}
              </p>
              <Link href={`${base}?kind=complaint&topic=${al.topic}`} className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white">
                {dict.feedback.admin.table.view}
              </Link>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{a.noAlerts}</p>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <p className="text-xs text-muted">{k.label}</p>
            <p className={`mt-1 text-2xl font-bold ${k.warn ? "text-red-700" : "text-navy-900"}`}>
              {k.value}
              {k.suffix && <span className="ms-1 text-xs font-medium text-muted">{k.suffix}</span>}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-navy-900">{a.charts.monthly}</h2>
          <div className="mt-4">
            <ColumnTrend
              points={s.monthly.map((m) => ({ label: m.month, value: m.avgSatisfaction, n: m.n }))}
              max={5}
              label={a.charts.monthly}
              empty={a.charts.noData}
            />
          </div>
        </section>
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-navy-900">{a.charts.service}</h2>
          <div className="mt-4">
            <HBars rows={s.items.map((i) => ({ label: ratingLabel(i.key), value: i.avg, note: i.n ? a.charts.n.replace("{n}", String(i.n)) : undefined }))} max={5} unit={` / 5`} empty={a.charts.noData} />
          </div>
        </section>
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-navy-900">{a.charts.prices}</h2>
          <p className="mt-1 text-sm text-muted">{t.f.pricePerception}</p>
          <div className="mt-4">
            <StackBar
              empty={a.charts.noData}
              parts={(Object.keys(s.priceDist) as (keyof typeof s.priceDist)[]).map((k, i) => ({ label: t.f.priceLevels[k], value: s.priceDist[k], color: PRICE_COLORS[i] }))}
            />
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
            <div><dt className="text-xs text-muted">{t.f.priceClear}</dt><dd className="font-bold text-navy-900">{s.priceClearYesPct}%</dd></div>
            <div><dt className="text-xs text-muted">{t.f.priceFits}</dt><dd className="font-bold text-navy-900">{s.priceFitYesPct}%</dd></div>
            <div><dt className="text-xs text-muted">{a.kpi.priceSatisfaction}</dt><dd className="font-bold text-navy-900">{s.pricePositivePct}%</dd></div>
          </dl>
        </section>
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-navy-900">{a.charts.kinds}</h2>
          <div className="mt-4">
            <StackBar
              empty={a.charts.noData}
              parts={(Object.keys(s.kinds) as (keyof typeof s.kinds)[]).map((k, i) => ({ label: kindLabel(k), value: s.kinds[k], color: KIND_COLORS[i] }))}
            />
          </div>
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-navy-900">{a.charts.customerTypes}</h3>
            <div className="mt-3">
              <HBars
                rows={[
                  { label: t.f.individual, value: s.byCustomerType.individual.avg, note: a.charts.n.replace("{n}", String(s.byCustomerType.individual.n)) },
                  { label: t.f.company, value: s.byCustomerType.company.avg, note: a.charts.n.replace("{n}", String(s.byCustomerType.company.n)) },
                ]}
                max={5}
                unit=" / 5"
                empty={a.charts.noData}
              />
            </div>
          </div>
        </section>
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="font-semibold text-navy-900">{a.charts.services}</h2>
          <div className="mt-4">
            <HBars rows={s.byService.map((x) => ({ label: x.service, value: x.avg, note: a.charts.n.replace("{n}", String(x.n)) }))} max={5} unit=" / 5" empty={a.charts.noData} />
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy-900">{a.table.title}</h2>
        <form method="get" action={base} className="mt-4 grid gap-3 md:grid-cols-6" role="search">
          <input type="hidden" name="days" value={days} />
          <input name="q" defaultValue={filters.q ?? ""} placeholder={a.table.search} aria-label={a.table.search} className="rounded-lg border border-line px-3 py-2 text-sm md:col-span-2" />
          <select name="status" aria-label={a.table.status} defaultValue={filters.status ?? ""} className="rounded-lg border border-line px-3 py-2 text-sm">
            <option value="">{a.table.status}: {a.table.all}</option>
            {STATUSES.map((v) => <option key={v} value={v}>{statusLabel(v)}</option>)}
          </select>
          <select name="kind" aria-label={a.table.kind} defaultValue={filters.kind ?? ""} className="rounded-lg border border-line px-3 py-2 text-sm">
            <option value="">{a.table.kind}: {a.table.all}</option>
            {KINDS.map((v) => <option key={v} value={v}>{kindLabel(v)}</option>)}
          </select>
          <select name="topic" aria-label={a.table.topic} defaultValue={filters.topic ?? ""} className="rounded-lg border border-line px-3 py-2 text-sm">
            <option value="">{a.table.topic}: {a.table.all}</option>
            {TOPICS.map((v) => <option key={v} value={v}>{t.f.topics[v]}</option>)}
          </select>
          <div className="flex gap-2 md:col-span-3">
            <input type="date" name="from" aria-label={a.table.from} defaultValue={filters.from ?? ""} dir="ltr" className="min-w-0 flex-1 rounded-lg border border-line px-2 py-2 text-sm" />
            <input type="date" name="to" aria-label={a.table.to} defaultValue={filters.to ?? ""} dir="ltr" className="min-w-0 flex-1 rounded-lg border border-line px-2 py-2 text-sm" />
            <button type="submit" className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white">{a.table.apply}</button>
          </div>
        </form>

        {table.length === 0 ? (
          <p className="mt-6 text-sm text-muted">{a.table.empty}</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-line text-start text-xs text-muted">
                  <th className="py-2 text-start font-medium">{a.table.ref}</th>
                  <th className="py-2 text-start font-medium">{a.table.date}</th>
                  <th className="py-2 text-start font-medium">{a.table.type}</th>
                  <th className="py-2 text-start font-medium">{a.table.rating}</th>
                  <th className="py-2 text-start font-medium">{a.table.details}</th>
                  <th className="py-2 text-start font-medium">{a.table.statusCol}</th>
                  <th className="py-2 text-start font-medium"><span className="sr-only">{a.table.action}</span></th>
                </tr>
              </thead>
              <tbody>
                {table.map((r) => (
                  <tr key={r.id} className="border-b border-line align-top">
                    <td className="py-2.5 font-mono text-xs" dir="ltr">{r.reference}</td>
                    <td className="py-2.5 text-xs text-muted">{formatDateTime(r.created_at, lang)}</td>
                    <td className="py-2.5">
                      {kindLabel(r.kind)}
                      {r.topic && <span className="block text-xs text-muted">{t.f.topics[r.topic as keyof typeof t.f.topics]}</span>}
                    </td>
                    <td className="py-2.5 font-semibold text-navy-900" dir="ltr">{r.overall_satisfaction} / 5</td>
                    <td className="max-w-xs py-2.5"><span className="line-clamp-2" dir="auto">{r.title}</span></td>
                    <td className="py-2.5">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${OPEN_STATUSES.includes(r.status as (typeof OPEN_STATUSES)[number]) ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`}>
                        {statusLabel(r.status)}
                      </span>
                    </td>
                    <td className="py-2.5 text-end">
                      <Link href={`${base}/${r.id}`} className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-navy-900 hover:bg-surface">{a.table.view}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-muted">{a.table.limit}</p>
          </div>
        )}
      </section>
      <p className="mt-6 text-xs text-muted">{a.privacy}</p>
    </AdminShell>
  );
}
