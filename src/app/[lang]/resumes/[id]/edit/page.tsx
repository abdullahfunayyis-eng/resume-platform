import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { saveResume } from "@/lib/resume/actions";
import { assistBullets, assistSkills, assistSummary, getAssistantStatus, setAiConsent } from "@/lib/assistant/actions";
import { getResumeDoc, getTemplates } from "@/lib/resume/queries";
import { AppHeader } from "@/components/layout/app-header";
import { FormAlert } from "@/components/auth/fields";
import { ResumeEditor } from "@/components/resume/editor/resume-editor";

export async function generateMetadata({ params }: PageProps<"/[lang]/resumes/[id]/edit">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).editor.steps[0], robots: { index: false } };
}

export default async function EditResumePage({ params, searchParams }: PageProps<"/[lang]/resumes/[id]/edit">) {
  const { lang, dict } = await resolveLang(params);
  const { id } = await params;
  await requireUser(lang, `/resumes/${id}/edit`);
  const [found, templates, status, sp] = await Promise.all([getResumeDoc(id), getTemplates(), getAssistantStatus(), searchParams]);
  const tailored = typeof sp.tailored === "string" ? /^(\d{1,3})-(\d{1,3})$/.exec(sp.tailored) : null;
  const banner = tailored
    ? dict.assistant.tailoredBanner.replace("{before}", tailored[1]).replace("{after}", tailored[2])
    : sp.translated === "1"
      ? dict.assistant.translatedBanner
      : sp.imported === "1"
        ? dict.import.banner
        : null;

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="resumes" />
      <main className="flex-1">
        {found && banner && (
          <div className="mx-auto max-w-6xl px-4 pt-4">
            <FormAlert tone="success">{banner}</FormAlert>
          </div>
        )}
        {found ? (
          <ResumeEditor
            lang={lang}
            t={dict.editor}
            exportT={dict.export}
            resumeId={id}
            initialDoc={found.doc}
            templates={templates.map((t) => ({ id: t.id, slug: t.slug, name: lang === "ar" ? t.name_ar : t.name_en, config: t.config }))}
            save={saveResume}
            assistT={dict.assistant}
            assistStatus={status}
            assistSummary={assistSummary}
            assistBullets={assistBullets}
            assistSkills={assistSkills}
            setAiConsent={setAiConsent}
          />
        ) : (
          <div className="mx-auto max-w-xl px-4 py-16">
            <FormAlert tone="error">{dict.editor.notFound}</FormAlert>
            <Link href={`/${lang}/resumes`} className="mt-4 inline-block font-semibold text-brand-700 hover:underline">
              {dict.editor.backToList}
            </Link>
          </div>
        )}
      </main>
    </>
  );
}
