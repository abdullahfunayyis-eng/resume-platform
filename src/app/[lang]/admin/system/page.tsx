import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { hasSecretKey, requireAdmin } from "@/lib/admin/guard";
import { countOpenMessages, getAudit, getErrors } from "@/lib/admin/queries";
import { providerInfo } from "@/lib/assistant/provider";
import { formatDateTime } from "@/lib/format";
import { AdminShell, SetupNotice } from "@/components/admin/admin-shell";

export async function generateMetadata({ params }: PageProps<"/[lang]/admin/system">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).adminPanel.nav.system, robots: { index: false } };
}

export default async function AdminSystem({ params }: PageProps<"/[lang]/admin/system">) {
  const { lang, dict } = await resolveLang(params);
  const ctx = await requireAdmin(lang, "/admin/system");
  if (ctx === "setup" || "issue" in ctx) return <SetupNotice lang={lang} dict={dict} issue={ctx === "setup" ? undefined : ctx.issue} />;
  const t = dict.adminPanel;
  const [errors, audit, open] = await Promise.all([getErrors(), getAudit(), countOpenMessages()]);
  const ai = providerInfo();
  const ok = (v: boolean) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${v ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-900"}`}>{v ? t.system.set : t.system.missing}</span>;

  return (
    <AdminShell lang={lang} dict={dict} ctx={ctx} active="system" badge={{ messages: open }}>
      <h1 className="text-2xl font-bold text-navy-900">{t.nav.system}</h1>
      <section className="mt-5 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy-900">{t.system.config}</h2>
        <dl className="mt-3 divide-y divide-line text-sm">
          <div className="flex items-center justify-between gap-3 py-2"><dt dir="auto">{t.system.secretKey}</dt><dd>{ok(hasSecretKey())}</dd></div>
          <div className="flex items-center justify-between gap-3 py-2"><dt dir="auto">{t.system.bootstrap}</dt><dd>{ok(Boolean(process.env.ADMIN_BOOTSTRAP_EMAIL?.trim()))}</dd></div>
          <div className="flex items-center justify-between gap-3 py-2">
            <dt>{t.system.aiProvider}</dt>
            <dd className="text-end text-xs">{ai.enabled ? <span dir="ltr">{ai.name} · {ai.model}</span> : t.system.aiOff}</dd>
          </div>
        </dl>
      </section>

      <section className="mt-5 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy-900">{t.system.errorsTitle}</h2>
        {errors.length === 0 ? <p className="mt-2 text-sm text-muted">{t.system.errorsEmpty}</p> : (
          <ul className="mt-2 divide-y divide-line text-sm">
            {errors.map((e, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2 py-2">
                <span dir="ltr" className="font-mono text-xs">{e.action}{e.code ? ` · ${e.code}` : ""}</span>
                <span className="text-xs text-muted">{formatDateTime(e.created_at, lang)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-5 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy-900">{t.system.auditTitle}</h2>
        {audit.length === 0 ? <p className="mt-2 text-sm text-muted">{t.system.auditEmpty}</p> : (
          <ul className="mt-2 divide-y divide-line text-sm">
            {audit.map((a, i) => (
              <li key={i} className="py-2">
                <p><span dir="ltr" className="font-mono text-xs">{a.action}</span>{a.metadata?.role ? <span className="text-xs"> ({String(a.metadata.role)})</span> : null}</p>
                <p className="text-xs text-muted">
                  {t.system.actor}: <span dir="ltr">{a.actor_email ?? "—"}</span>
                  {a.target_email && <> · {t.system.target}: <span dir="ltr">{a.target_email}</span></>} · {formatDateTime(a.created_at, lang)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminShell>
  );
}
