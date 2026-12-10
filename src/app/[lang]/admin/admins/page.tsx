import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { can, requireAdmin } from "@/lib/admin/guard";
import { countOpenMessages, listAdmins } from "@/lib/admin/queries";
import { grantRole, revokeRole } from "@/lib/admin/actions";
import { formatDateTime } from "@/lib/format";
import { AdminShell, SetupNotice } from "@/components/admin/admin-shell";
import { ActionButton } from "@/components/admin/action-button";
import { GrantForm } from "@/components/admin/grant-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/admin/admins">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).adminPanel.nav.admins, robots: { index: false } };
}

export default async function AdminAdmins({ params }: PageProps<"/[lang]/admin/admins">) {
  const { lang, dict } = await resolveLang(params);
  const ctx = await requireAdmin(lang, "/admin/admins");
  if (ctx === "setup" || "issue" in ctx) return <SetupNotice lang={lang} dict={dict} issue={ctx === "setup" ? undefined : ctx.issue} />;
  const t = dict.adminPanel;
  const [admins, open] = await Promise.all([listAdmins(), countOpenMessages()]);
  const isSuper = can.manageRoles(ctx.role);

  return (
    <AdminShell lang={lang} dict={dict} ctx={ctx} active="admins" badge={{ messages: open }}>
      <h1 className="text-2xl font-bold text-navy-900">{t.nav.admins}</h1>
      <p className="mt-1 text-sm text-muted">{t.admins.rolesHelp}</p>
      <section className="mt-5 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy-900">{t.admins.listTitle}</h2>
        <ul className="mt-3 divide-y divide-line">
          {admins.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-navy-900">
                  {a.full_name || "—"} {a.id === ctx.user.id && <span className="text-xs text-muted">({t.admins.you})</span>}
                </p>
                <p className="truncate text-sm text-navy-800" dir="ltr">{a.email}</p>
                <p className="text-xs text-muted">{formatDateTime(a.created_at, lang)}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-xs font-semibold text-white">{t.badge[a.role!]}</span>
                {isSuper && a.id !== ctx.user.id && <ActionButton action={revokeRole} args={[a.id]} label={t.admins.revoke} confirmText={t.admins.confirmRevoke} errors={t.errors} tone="danger" />}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="mt-5 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy-900">{t.admins.grantTitle}</h2>
        <div className="mt-3">{isSuper ? <GrantForm t={t} grant={grantRole} /> : <p className="text-sm text-muted">{t.admins.onlySuper}</p>}</div>
      </section>
    </AdminShell>
  );
}
