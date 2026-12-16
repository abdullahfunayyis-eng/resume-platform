import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireAdmin } from "@/lib/admin/guard";
import { getAlertThreshold } from "@/lib/feedback/queries";
import { AdminShell, SetupNotice } from "@/components/admin/admin-shell";
import { ThresholdForm } from "@/components/feedback/threshold-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/admin/feedback/settings">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).feedback.admin.settings.title, robots: { index: false } };
}

export default async function AdminFeedbackSettings({ params }: PageProps<"/[lang]/admin/feedback/settings">) {
  const { lang, dict } = await resolveLang(params);
  const ctx = await requireAdmin(lang, "/admin/feedback/settings");
  if (ctx === "setup" || "issue" in ctx) return <SetupNotice lang={lang} dict={dict} issue={ctx === "setup" ? undefined : ctx.issue} />;
  const a = dict.feedback.admin;
  const t = a.settings;
  const threshold = await getAlertThreshold();
  const isSuper = ctx.role === "super_admin";

  return (
    <AdminShell lang={lang} dict={dict} ctx={ctx} active="feedback">
      <Link href={`/${lang}/admin/feedback`} className="text-sm font-semibold text-brand-700 hover:underline">← {t.back}</Link>
      <h1 className="mt-3 text-2xl font-bold text-navy-900">{t.title}</h1>
      <section className="mt-5 max-w-xl space-y-4 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <p className="text-sm leading-relaxed text-navy-800">{t.intro}</p>
        {isSuper ? (
          <ThresholdForm
            initial={threshold}
            labels={{ threshold: t.threshold, hint: t.hint, save: t.save, saved: t.saved }}
            errors={a.errors}
          />
        ) : (
          <div>
            <p className="text-sm text-navy-900">{t.threshold}: <strong dir="ltr">{threshold}</strong></p>
            <p className="mt-2 rounded-lg bg-surface p-3 text-xs text-muted">{t.readOnly}</p>
          </div>
        )}
        <p className="text-xs text-muted">{t.audit}</p>
      </section>
    </AdminShell>
  );
}
