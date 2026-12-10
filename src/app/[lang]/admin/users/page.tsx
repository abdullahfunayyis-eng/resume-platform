import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { can, requireAdmin } from "@/lib/admin/guard";
import { countOpenMessages, listUsers } from "@/lib/admin/queries";
import { setUserSuspended } from "@/lib/admin/actions";
import { formatDateTime } from "@/lib/format";
import { AdminShell, SetupNotice } from "@/components/admin/admin-shell";
import { ActionButton } from "@/components/admin/action-button";

export async function generateMetadata({ params }: PageProps<"/[lang]/admin/users">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).adminPanel.nav.users, robots: { index: false } };
}

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
const SIZE = 25;

export default async function AdminUsers({ params, searchParams }: PageProps<"/[lang]/admin/users">) {
  const { lang, dict } = await resolveLang(params);
  const ctx = await requireAdmin(lang, "/admin/users");
  if (ctx === "setup" || "issue" in ctx) return <SetupNotice lang={lang} dict={dict} issue={ctx === "setup" ? undefined : ctx.issue} />;
  const t = dict.adminPanel;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const page = Math.max(0, Number(sp.page) || 0);
  const [{ rows, total }, open] = await Promise.all([listUsers(q, page, SIZE), countOpenMessages()]);
  const link = (p: number) => `/${lang}/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <AdminShell lang={lang} dict={dict} ctx={ctx} active="users" badge={{ messages: open }}>
      <h1 className="text-2xl font-bold text-navy-900">{t.nav.users}</h1>
      <form method="get" className="mt-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder={t.users.search} aria-label={t.users.search} className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3.5 py-2.5" />
        <button type="submit" className="rounded-lg bg-navy-900 px-4 font-semibold text-white">{t.users.searchBtn}</button>
      </form>
      <p className="mt-3 text-sm text-muted">{fill(t.users.total, { n: total })}</p>

      {rows.length === 0 ? (
        <p className="mt-6 text-sm text-muted">{t.users.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((u) => (
            <li key={u.id} className="rounded-xl border border-line bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-navy-900">{u.full_name || "—"}</p>
                  <p className="truncate text-sm text-navy-800" dir="ltr">{u.email}</p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {u.role && <span className="rounded-full bg-navy-900 px-2.5 py-0.5 font-semibold text-white">{t.badge[u.role]}</span>}
                  {u.banned && <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-semibold text-red-800">{t.users.suspended}</span>}
                  {!u.email_confirmed && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900">{t.users.unconfirmed}</span>}
                </div>
              </div>
              <p className="mt-2 text-xs text-muted">
                {t.users.joined}: {formatDateTime(u.created_at, lang)} · {t.users.lastSeen}: {u.last_sign_in_at ? formatDateTime(u.last_sign_in_at, lang) : t.users.never}
              </p>
              <p className="mt-0.5 text-xs text-navy-800">{fill(t.users.counts, { r: u.resumes, a: u.analyses, l: u.letters })}</p>
              {can.manageUsers(ctx.role) && !u.role && u.id !== ctx.user.id && (
                <div className="mt-3">
                  {u.banned ? (
                    <ActionButton action={setUserSuspended} args={[u.id, false]} label={t.users.reactivate} errors={t.errors} />
                  ) : (
                    <ActionButton action={setUserSuspended} args={[u.id, true]} label={t.users.suspend} confirmText={t.users.confirmSuspend} errors={t.errors} tone="danger" />
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex justify-between">
        {page > 0 ? <Link href={link(page - 1)} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">{t.users.prev}</Link> : <span />}
        {(page + 1) * SIZE < total && <Link href={link(page + 1)} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">{t.users.next}</Link>}
      </div>
    </AdminShell>
  );
}
