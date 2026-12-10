import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { listLetters } from "@/lib/assistant/letters-queries";
import { deleteCoverLetter } from "@/lib/assistant/actions";
import { formatDateTime } from "@/lib/format";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FormAlert } from "@/components/auth/fields";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { buttonClasses } from "@/components/ui/button-link";

export async function generateMetadata({ params }: PageProps<"/[lang]/cover-letters">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).letters.title, robots: { index: false } };
}

export default async function LettersPage({ params, searchParams }: PageProps<"/[lang]/cover-letters">) {
  const { lang, dict } = await resolveLang(params);
  await requireUser(lang, "/cover-letters");
  const t = dict.letters;
  const [letters, sp] = await Promise.all([listLetters(), searchParams]);

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="coverLetters" />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{t.title}</h1>
            <p className="mt-1 text-sm text-muted">{t.subtitle}</p>
          </div>
          <Link href={`/${lang}/cover-letters/new`} className={buttonClasses("primary")}>{t.new}</Link>
        </div>
        {sp.done === "deleted" && <div className="mt-4"><FormAlert tone="success">{t.deleted}</FormAlert></div>}
        {letters.length === 0 ? (
          <p className="mt-8 rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-muted">{t.empty}</p>
        ) : (
          <ul className="mt-6 space-y-2">
            {letters.map((l) => (
              <li key={l.id} className="flex items-center gap-3 rounded-xl border border-line bg-white p-3 shadow-sm">
                <Link href={`/${lang}/cover-letters/${l.id}`} className="min-w-0 flex-1">
                  <span dir="auto" className="block truncate font-semibold text-navy-900 hover:text-brand-700">{l.title}</span>
                  <span className="block text-xs text-muted">{t.updated}: {formatDateTime(l.updated_at, lang)} · {l.locale === "ar" ? "العربية" : "English"}</span>
                </Link>
                <form action={deleteCoverLetter}>
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={l.id} />
                  <ConfirmSubmit message={t.confirmDelete} className="rounded-lg px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50">{t.delete}</ConfirmSubmit>
                </form>
              </li>
            ))}
          </ul>
        )}
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
