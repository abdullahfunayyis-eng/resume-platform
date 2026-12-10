import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { getLetter } from "@/lib/assistant/letters-queries";
import { saveCoverLetter } from "@/lib/assistant/actions";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FormAlert } from "@/components/auth/fields";
import { LetterEditor } from "@/components/letters/letter-editor";

export async function generateMetadata({ params }: PageProps<"/[lang]/cover-letters/[id]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).letters.title, robots: { index: false } };
}

export default async function LetterPage({ params, searchParams }: PageProps<"/[lang]/cover-letters/[id]">) {
  const { lang, dict } = await resolveLang(params);
  const { id } = await params;
  await requireUser(lang, `/cover-letters/${id}`);
  const t = dict.letters;
  const [letter, sp] = await Promise.all([getLetter(id), searchParams]);
  const back = lang === "ar" ? "→" : "←";

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="coverLetters" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <Link href={`/${lang}/cover-letters`} className="text-sm font-medium text-brand-700 hover:underline">
          {back} {t.back}
        </Link>
        <div className="mt-4">
          {letter ? (
            <LetterEditor id={letter.id} initial={{ title: letter.title, content: letter.content }} locale={letter.locale} t={t} save={saveCoverLetter} isNew={sp.new === "1"} />
          ) : (
            <FormAlert tone="error">{t.notFound}</FormAlert>
          )}
        </div>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
