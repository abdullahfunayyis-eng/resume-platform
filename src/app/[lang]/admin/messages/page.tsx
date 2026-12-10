import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireAdmin } from "@/lib/admin/guard";
import { countOpenMessages, listMessages } from "@/lib/admin/queries";
import { setMessageHandled } from "@/lib/admin/actions";
import { formatDateTime } from "@/lib/format";
import { AdminShell, SetupNotice } from "@/components/admin/admin-shell";
import { ActionButton } from "@/components/admin/action-button";

export async function generateMetadata({ params }: PageProps<"/[lang]/admin/messages">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).adminPanel.nav.messages, robots: { index: false } };
}

export default async function AdminMessages({ params, searchParams }: PageProps<"/[lang]/admin/messages">) {
  const { lang, dict } = await resolveLang(params);
  const ctx = await requireAdmin(lang, "/admin/messages");
  if (ctx === "setup" || "issue" in ctx) return <SetupNotice lang={lang} dict={dict} issue={ctx === "setup" ? undefined : ctx.issue} />;
  const t = dict.adminPanel;
  const sp = await searchParams;
  const filter = sp.filter === "all" ? "all" : "open";
  const [messages, open] = await Promise.all([listMessages(filter), countOpenMessages()]);

  return (
    <AdminShell lang={lang} dict={dict} ctx={ctx} active="messages" badge={{ messages: open }}>
      <h1 className="text-2xl font-bold text-navy-900">{t.nav.messages}</h1>
      <div className="mt-4 flex gap-1 text-sm">
        {(["open", "all"] as const).map((f) => (
          <Link key={f} href={`/${lang}/admin/messages?filter=${f}`} aria-current={f === filter ? "true" : undefined} className={`rounded-lg px-3 py-1.5 ${f === filter ? "bg-navy-900 text-white" : "border border-line bg-white"}`}>
            {t.messages[f]}{f === "open" ? ` (${open})` : ""}
          </Link>
        ))}
      </div>
      {messages.length === 0 ? (
        <p className="mt-6 text-sm text-muted">{t.messages.empty}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {messages.map((m) => (
            <li key={m.id} className={`rounded-xl border bg-white p-4 shadow-sm ${m.handled ? "border-line opacity-75" : "border-amber-200"}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold text-navy-900" dir="auto">{m.name}</p>
                <p className="text-xs text-muted">{formatDateTime(m.created_at, lang)}</p>
              </div>
              <p className="text-sm text-navy-800" dir="ltr">{m.email}</p>
              {m.subject && <p className="mt-2 font-medium text-navy-900" dir="auto">{m.subject}</p>}
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-800" dir="auto">{m.message}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <a href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(m.subject ? `Re: ${m.subject}` : "Re:")}`} className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white">
                  {t.messages.reply}
                </a>
                {m.handled ? (
                  <>
                    <span className="text-xs text-green-800">✓ {t.messages.handled}</span>
                    <ActionButton action={setMessageHandled} args={[m.id, false]} label={t.messages.reopen} errors={t.errors} />
                  </>
                ) : (
                  <ActionButton action={setMessageHandled} args={[m.id, true]} label={t.messages.markHandled} errors={t.errors} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </AdminShell>
  );
}
