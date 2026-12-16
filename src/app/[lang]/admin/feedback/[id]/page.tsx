import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireAdmin } from "@/lib/admin/guard";
import { getFeedbackDetail, listAssignees } from "@/lib/feedback/queries";
import { SERVICE_RATINGS, serviceAverage } from "@/lib/feedback/schema";
import { formatDateTime } from "@/lib/format";
import { AdminShell, SetupNotice } from "@/components/admin/admin-shell";
import { FollowUpForm, NoteForm } from "@/components/feedback/follow-up-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/admin/feedback/[id]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).feedback.admin.detail.followUp, robots: { index: false } };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminFeedbackDetail({ params }: PageProps<"/[lang]/admin/feedback/[id]">) {
  const { lang, dict } = await resolveLang(params);
  const { id } = await params;
  const ctx = await requireAdmin(lang, `/admin/feedback/${id}`);
  if (ctx === "setup" || "issue" in ctx) return <SetupNotice lang={lang} dict={dict} issue={ctx === "setup" ? undefined : ctx.issue} />;
  if (!UUID.test(id)) notFound();

  const t = dict.feedback;
  const a = t.admin;
  const d = a.detail;
  const [{ row, notes, history }, assignees] = await Promise.all([getFeedbackDetail(id), listAssignees()]);
  if (!row) notFound();

  const when = (v: string | null) => (v ? formatDateTime(v, lang) : d.none);
  const yn = (v: boolean) => (v ? d.yes : d.no);
  const statusLabel = Object.fromEntries(Object.entries(a.status));
  const assigneeEmail = (uid: string | null) => assignees.find((x) => x.user_id === uid)?.email ?? null;
  const fieldName = (f: string) => d.fields[f as keyof typeof d.fields] ?? f;
  const valueOf = (field: string, v: string | null) => {
    if (!v) return d.none;
    if (field === "status") return statusLabel[v] ?? v;
    if (field === "assignee") return assigneeEmail(v) ?? v;
    return v;
  };
  const avg = serviceAverage(Object.fromEntries(SERVICE_RATINGS.map((k) => [k, (row as Record<string, unknown>)[`rate_${k}`] as number | null])));
  const emails = new Map(assignees.map((x) => [x.user_id, x.email]));

  return (
    <AdminShell lang={lang} dict={dict} ctx={ctx} active="feedback">
      <Link href={`/${lang}/admin/feedback`} className="text-sm font-semibold text-brand-700 hover:underline">← {d.back}</Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm text-muted" dir="ltr">{row.reference}</p>
          <h1 className="mt-1 text-2xl font-bold text-navy-900" dir="auto">{row.title}</h1>
          <p className="mt-1 text-sm text-muted">{t.f.kinds[row.kind as keyof typeof t.f.kinds]}{row.topic ? ` · ${t.f.topics[row.topic as keyof typeof t.f.topics]}` : ""} · {when(row.created_at)}</p>
        </div>
        <span className="rounded-full bg-surface px-3 py-1 text-sm font-semibold text-navy-900">{statusLabel[row.status] ?? row.status}</span>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="font-semibold text-navy-900">{t.sections.notes}</h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-navy-800" dir="auto">{row.details}</p>
          {row.expected_resolution && (
            <div>
              <p className="text-xs font-semibold text-muted">{d.expected}</p>
              <p className="mt-1 whitespace-pre-line text-sm text-navy-800" dir="auto">{row.expected_resolution}</p>
            </div>
          )}
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-muted">{d.customer}</dt><dd className="font-medium text-navy-900" dir="auto">{row.customer_name || d.notProvided}</dd></div>
            <div><dt className="text-xs text-muted">{d.phone}</dt><dd className="font-medium text-navy-900" dir="ltr">{row.customer_phone || d.notProvided}</dd></div>
            <div><dt className="text-xs text-muted">{d.customerType}</dt><dd className="font-medium text-navy-900">{t.f[row.customer_type as "individual" | "company"]}</dd></div>
            <div><dt className="text-xs text-muted">{d.visitDate}</dt><dd className="font-medium text-navy-900" dir="ltr">{row.visit_date}</dd></div>
            <div><dt className="text-xs text-muted">{d.service}</dt><dd className="font-medium text-navy-900" dir="auto">{row.service_type}</dd></div>
            <div><dt className="text-xs text-muted">{d.wantsContact}</dt><dd className="font-medium text-navy-900">{yn(row.wants_contact)}</dd></div>
            <div><dt className="text-xs text-muted">{d.resolvedAt}</dt><dd className="font-medium text-navy-900">{when(row.resolved_at)}</dd></div>
          </dl>
        </section>

        <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-navy-900">{d.ratings}</h2>
          <ul className="space-y-2 text-sm">
            {SERVICE_RATINGS.map((k) => {
              const v = (row as Record<string, unknown>)[`rate_${k}`] as number | null;
              return (
                <li key={k} className="flex justify-between gap-3">
                  <span className="text-navy-800">{t.f.ratings[k]}</span>
                  <span className="font-semibold text-navy-900" dir="ltr">{v === null ? d.none : `${v} / 5`}</span>
                </li>
              );
            })}
            <li className="flex justify-between gap-3 border-t border-line pt-2">
              <span className="font-semibold">{a.kpi.avgService}</span>
              <span className="font-bold" dir="ltr">{avg === null ? d.none : avg.toFixed(1)}</span>
            </li>
          </ul>
          <h3 className="pt-2 font-semibold text-navy-900">{d.prices}</h3>
          <ul className="space-y-1 text-sm text-navy-800">
            <li>{t.f.pricePerception}: <strong>{t.f.priceLevels[row.price_perception as keyof typeof t.f.priceLevels]}</strong></li>
            <li>{t.f.priceClear}: <strong>{d.yesPartlyNo[row.price_clear as "yes"]}</strong></li>
            <li>{t.f.priceFits}: <strong>{d.yesPartlyNo[row.price_fits_quality as "yes"]}</strong></li>
            {row.suggested_price !== null && <li>{d.suggestedPrice}: <strong dir="ltr">{Number(row.suggested_price).toLocaleString("en-US")}</strong></li>}
          </ul>
          <h3 className="pt-2 font-semibold text-navy-900">{d.satisfaction}</h3>
          <ul className="space-y-1 text-sm text-navy-800">
            <li>{t.f.overall}: <strong dir="ltr">{row.overall_satisfaction} / 5</strong></li>
            <li>{d.recommend}: <strong>{t.f.recommendOptions[row.recommend as keyof typeof t.f.recommendOptions]}</strong></li>
            {row.liked_most && <li dir="auto">{d.likedMost}: {row.liked_most}</li>}
          </ul>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy-900">{d.followUp}</h2>
        <div className="mt-4">
          <FollowUpForm
            id={row.id}
            status={row.status}
            assigneeId={row.assignee_id}
            actionTaken={row.action_taken}
            assignees={assignees}
            unassigned={d.unassigned}
            dict={{
              statusLabel: statusLabel,
              assignee: d.assignee,
              unassigned: d.unassigned,
              actionTaken: d.actionTaken,
              actionPh: d.actionPh,
              save: d.save,
              saved: d.saved,
              status: d.status,
              addNote: d.addNote,
              errors: a.errors,
            }}
          />
        </div>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-navy-900">{d.notesTitle}</h2>
          <p className="mt-1 text-xs text-muted">{d.notesHint}</p>
          <div className="mt-4">
            <NoteForm id={row.id} dict={{ notePh: d.notePh, addNote: d.addNote, errors: a.errors, saved: d.saved }} />
          </div>
          {notes.length === 0 ? (
            <p className="mt-4 text-sm text-muted">{d.noNotes}</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {notes.map((n) => (
                <li key={n.id} className="rounded-lg bg-surface p-3 text-sm">
                  <p className="whitespace-pre-line text-navy-900" dir="auto">{n.body}</p>
                  <p className="mt-1 text-xs text-muted" dir="ltr">{emails.get(n.author_id ?? "") ?? "—"} · {formatDateTime(n.created_at, lang)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-navy-900">{d.historyTitle}</h2>
          {history.length === 0 ? (
            <p className="mt-4 text-sm text-muted">{d.historyEmpty}</p>
          ) : (
            <ul className="mt-4 space-y-3 text-sm">
              {history.map((h) => (
                <li key={h.id} className="border-b border-line pb-2">
                  <p className="text-navy-900" dir="auto">
                    {d.change.replace("{field}", fieldName(h.field) as string).replace("{old}", valueOf(h.field, h.old_value) as string).replace("{new}", valueOf(h.field, h.new_value) as string)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted" dir="ltr">{emails.get(h.actor_id ?? "") ?? "—"} · {formatDateTime(h.created_at, lang)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <p className="mt-6 text-xs text-muted">🔒 {a.privacy}</p>
    </AdminShell>
  );
}
