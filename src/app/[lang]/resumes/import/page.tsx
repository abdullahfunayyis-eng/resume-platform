import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { createImportedResume, previewImport } from "@/lib/import/actions";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { ImportFlow } from "@/components/import/import-flow";

export async function generateMetadata({ params }: PageProps<"/[lang]/resumes/import">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).import.title, robots: { index: false } };
}

export default async function ImportPage({ params }: PageProps<"/[lang]/resumes/import">) {
  const { lang, dict } = await resolveLang(params);
  await requireUser(lang, "/resumes/import");
  const t = dict.import;
  return (
    <>
      <AppHeader lang={lang} dict={dict} active="resumes" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{t.title}</h1>
        <p className="mt-1 text-sm text-muted">{t.subtitle}</p>
        <ImportFlow lang={lang} t={t} levels={dict.editor.levels} preview={previewImport} create={createImportedResume} />
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
