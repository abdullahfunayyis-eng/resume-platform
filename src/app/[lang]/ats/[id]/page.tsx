import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { getAnalysis } from "@/lib/ats/queries";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FormAlert } from "@/components/auth/fields";
import { ReportView } from "@/components/ats/report-view";

export async function generateMetadata({ params }: PageProps<"/[lang]/ats/[id]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).ats.report.title, robots: { index: false } };
}

export default async function AtsReportPage({ params }: PageProps<"/[lang]/ats/[id]">) {
  const { lang, dict } = await resolveLang(params);
  const { id } = await params;
  await requireUser(lang, `/ats/${id}`);
  const t = dict.ats;
  const r = await getAnalysis(id);

  if (!r) {
    return (
      <>
        <AppHeader lang={lang} dict={dict} active="ats" />
        <main className="mx-auto max-w-xl flex-1 px-4 py-16">
          <FormAlert tone="error">{t.report.notFound}</FormAlert>
        </main>
      </>
    );
  }

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="ats" />
      <ReportView lang={lang} dict={dict} r={r} />
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
