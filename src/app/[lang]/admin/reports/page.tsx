import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireAdmin } from "@/lib/admin/guard";
import { REPORT_TYPES, type ReportType } from "@/lib/feedback/analytics";
import { countOpenComplaints } from "@/lib/feedback/queries";
import { formatDateTime } from "@/lib/format";
import { AdminShell, SetupNotice } from "@/components/admin/admin-shell";

export async function generateMetadata({ params }: PageProps<"/[lang]/admin/reports">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).feedback.admin.reports.title, robots: { index: false } };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default async function AdminReports({ params, searchParams }: PageProps<"/[lang]/admin/reports">) {
  const { lang, dict } = await resolveLang(params);
  const ctx = await requireAdmin(lang, "/admin/reports");
  if (ctx === "setup" || "issue" in ctx) return <SetupNotice lang={lang} dict={dict} issue={ctx === "setup" ? undefined : ctx.issue} />;
  const t = dict.feedback.admin.reports;
  const sp = await searchParams;
  const sv = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  // Default report: the satisfaction report over the last 12 months.
  const type = (REPORT_TYPES.includes(sv("type") as ReportType) ? sv("type") : "satisfaction") as ReportType;
  const from = sv("from") && DATE.test(sv("from")!) ? sv("from") : undefined;
  const to = sv("to") && DATE.test(sv("to")!) ? sv("to") : undefined;

  const { buildReport } = await import("@/lib/feedback/report");
  const [m, open] = await Promise.all([buildReport(type, lang, dict, { from, to }), countOpenComplaints()]);
  const s = m.summary;
  const dt = dict.feedback;
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-SA-u-nu-latn" : "en-US");
  const exportQs = (format: "pdf" | "xlsx") => `/api/admin/reports?${new URLSearchParams({ type, from: m.from, to: m.to, lang, format }).toString()}`;
  const sec = "rounded-2xl border border-line bg-white p-5 shadow-sm";

  return (
    <AdminShell lang={lang} dict={dict} ctx={ctx} active="reports" badge={{ feedback: open }}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{t.title}</h1>
          <p className="mt-1 text-sm text-muted">{t.types[type]} · {t.period}: {m.from} – {m.to} · {t.recordCount.replace("{n}", nf.format(m.records.length))}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={exportQs("pdf")} className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800">{t.pdf}</a>
          <a href={exportQs("xlsx")} className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-surface">{t.xlsx}</a>
        </div>
      </div>

      <form method="get" action={`/${lang}/admin/reports`} className="mt-5 grid gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm sm:grid-cols-5" role="search">
        <label className="block text-sm sm:col-span-2">
          <span className="mb-1 block text-xs font-medium text-muted">{t.type}</span>
          <select name="type" defaultValue={type} className="w-full rounded-lg border border-line px-3 py-2 text-sm">
            {REPORT_TYPES.map((k) => <option key={k} value={k}>{t.types[k]}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-xs font-medium text-muted">{t.from}</span>
          <input type="date" name="from" defaultValue={m.from} dir="ltr" className="w-full rounded-lg border border-line px-3 py-2 text-sm" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-xs font-medium text-muted">{t.to}</span>
          <input type="date" name="to" defaultValue={m.to} dir="ltr" className="w-full rounded-lg border border-line px-3 py-2 text-sm" />
        </label>
        <div className="flex items-end">
          <button type="submit" className="w-full rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">{t.apply}</button>
        </div>
      </form>

      <article className="mt-6 space-y-4" aria-label={t.docTitle}>
        <section className={sec}>
          <h2 className="font-semibold text-navy-900">{t.execSummary}</h2>
          <p className="mt-2 text-sm leading-relaxed text-navy-800">{m.execText}</p>
        </section>

        <section className={sec}>
          <h2 className="font-semibold text-navy-900">{t.totals}</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [t.labels.total, s.total],
              [t.labels.complaints, s.kinds.complaint],
              [t.labels.suggestions, s.kinds.suggestion],
              [t.labels.open, s.openComplaints],
              [t.labels.praise, s.kinds.praise],
              [t.labels.notes, s.kinds.note],
              [t.labels.pricePositive, `${s.pricePositivePct}%`],
              [t.labels.recommendYes, `${s.recommendYesPct}%`],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-xl bg-surface p-3">
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="mt-1 text-xl font-bold text-navy-900">{typeof v === "number" ? nf.format(v) : v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={sec}>
          <h2 className="font-semibold text-navy-900">{t.averages}</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <ul className="space-y-1 text-sm text-navy-800">
              <li>{t.labels.satisfaction}: <strong dir="ltr">{s.avgSatisfaction?.toFixed(1) ?? "—"} / 5</strong></li>
              <li>{t.labels.service}: <strong dir="ltr">{s.avgService?.toFixed(1) ?? "—"} / 5</strong></li>
              <li>{t.labels.priceClear}: <strong>{s.priceClearYesPct}%</strong></li>
              <li>{t.labels.priceFit}: <strong>{s.priceFitYesPct}%</strong></li>
            </ul>
            <table className="w-full text-sm">
              <tbody>
                {s.items.map((i) => (
                  <tr key={i.key} className="border-b border-line last:border-0">
                    <td className="py-1.5">{t.itemNames[i.key]}</td>
                    <td className="py-1.5 text-end font-semibold text-navy-900" dir="ltr">{i.avg === null ? "—" : `${i.avg.toFixed(1)} / 5`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className={sec}>
            <h2 className="font-semibold text-navy-900">{t.topComplaints}</h2>
            {s.topComplaints.length === 0 ? <p className="mt-2 text-sm text-muted">{t.none}</p> : (
              <ol className="mt-2 list-decimal space-y-1 ps-5 text-sm text-navy-800">
                {s.topComplaints.map((x) => <li key={x.title}>{x.title} <span className="text-muted">({t.count.replace("{n}", String(x.count))})</span></li>)}
              </ol>
            )}
          </section>
          <section className={sec}>
            <h2 className="font-semibold text-navy-900">{t.topSuggestions}</h2>
            {s.topSuggestions.length === 0 ? <p className="mt-2 text-sm text-muted">{t.none}</p> : (
              <ol className="mt-2 list-decimal space-y-1 ps-5 text-sm text-navy-800">
                {s.topSuggestions.map((x) => <li key={x.title}>{x.title} <span className="text-muted">({t.count.replace("{n}", String(x.count))})</span></li>)}
              </ol>
            )}
          </section>
          <section className={sec}>
            <h2 className="font-semibold text-navy-900">{t.strengths}</h2>
            <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-navy-800">
              {m.strengthNames.length ? m.strengthNames.map((x) => <li key={x}>{x}</li>) : <li className="list-none text-muted">{t.none}</li>}
            </ul>
          </section>
          <section className={sec}>
            <h2 className="font-semibold text-navy-900">{t.weaknesses}</h2>
            <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-navy-800">
              {m.weaknessNames.length ? m.weaknessNames.map((x) => <li key={x}>{x}</li>) : <li className="list-none text-muted">{t.none}</li>}
            </ul>
          </section>
        </div>

        <section className={sec}>
          <h2 className="font-semibold text-navy-900">{t.recommendations}</h2>
          <ul className="mt-2 list-disc space-y-2 ps-5 text-sm leading-relaxed text-navy-800">
            {m.recommendationTexts.map((x) => <li key={x}>{x}</li>)}
          </ul>
        </section>

        <section className={sec}>
          <h2 className="font-semibold text-navy-900">{t.labels.records} ({nf.format(m.records.length)})</h2>
          {m.records.length === 0 ? (
            <p className="mt-2 text-sm text-muted">{t.noRecords}</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-xs text-muted">
                    <th className="py-2 text-start font-medium">{t.columns.reference}</th>
                    <th className="py-2 text-start font-medium">{t.columns.date}</th>
                    <th className="py-2 text-start font-medium">{t.columns.kind}</th>
                    <th className="py-2 text-start font-medium">{t.columns.topic}</th>
                    <th className="py-2 text-start font-medium">{t.columns.title}</th>
                    <th className="py-2 text-center font-medium">{t.columns.satisfaction}</th>
                    <th className="py-2 text-start font-medium">{t.columns.status}</th>
                  </tr>
                </thead>
                <tbody>
                  {m.records.slice(0, 50).map((r) => (
                    <tr key={r.id} className="border-b border-line">
                      <td className="py-2 font-mono text-xs" dir="ltr">{r.reference}</td>
                      <td className="py-2 text-xs text-muted">{formatDateTime(r.created_at, lang)}</td>
                      <td className="py-2">{dt.f.kinds[r.kind]}</td>
                      <td className="py-2">{r.topic ? dt.f.topics[r.topic] : "—"}</td>
                      <td className="py-2" dir="auto">{r.title}</td>
                      <td className="py-2 text-center font-semibold" dir="ltr">{r.overall_satisfaction}</td>
                      <td className="py-2">{dt.admin.status[r.status]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </article>
      <p className="mt-6 text-xs text-muted">🔒 {t.privacy}</p>
    </AdminShell>
  );
}
