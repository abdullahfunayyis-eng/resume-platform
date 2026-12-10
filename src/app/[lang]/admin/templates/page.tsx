import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { can, requireAdmin } from "@/lib/admin/guard";
import { countOpenMessages, listTemplates } from "@/lib/admin/queries";
import { setTemplateActive } from "@/lib/admin/actions";
import { AdminShell, SetupNotice } from "@/components/admin/admin-shell";
import { ActionButton } from "@/components/admin/action-button";

export async function generateMetadata({ params }: PageProps<"/[lang]/admin/templates">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).adminPanel.nav.templates, robots: { index: false } };
}

export default async function AdminTemplates({ params }: PageProps<"/[lang]/admin/templates">) {
  const { lang, dict } = await resolveLang(params);
  const ctx = await requireAdmin(lang, "/admin/templates");
  if (ctx === "setup" || "issue" in ctx) return <SetupNotice lang={lang} dict={dict} issue={ctx === "setup" ? undefined : ctx.issue} />;
  const t = dict.adminPanel;
  const [templates, open] = await Promise.all([listTemplates(), countOpenMessages()]);
  const editable = can.manageTemplates(ctx.role);

  return (
    <AdminShell lang={lang} dict={dict} ctx={ctx} active="templates" badge={{ messages: open }}>
      <h1 className="text-2xl font-bold text-navy-900">{t.nav.templates}</h1>
      <p className="mt-1 text-sm text-muted">{t.templates.help}</p>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {templates.map((tpl) => (
          <li key={tpl.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white p-4 shadow-sm">
            <div className="min-w-0">
              <p className="truncate font-semibold text-navy-900">{lang === "ar" ? tpl.name_ar : tpl.name_en}</p>
              <p className="text-xs text-muted" dir="ltr">{tpl.slug}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tpl.is_active ? "bg-green-100 text-green-800" : "bg-surface text-muted"}`}>{tpl.is_active ? t.templates.active : t.templates.inactive}</span>
              {editable && <ActionButton action={setTemplateActive} args={[tpl.id, !tpl.is_active]} label={tpl.is_active ? t.templates.disable : t.templates.enable} errors={t.errors} />}
            </div>
          </li>
        ))}
      </ul>
    </AdminShell>
  );
}
