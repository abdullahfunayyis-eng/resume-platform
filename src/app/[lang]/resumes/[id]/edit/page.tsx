import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { saveResume } from "@/lib/resume/actions";
import { getResumeDoc, getTemplates } from "@/lib/resume/queries";
import { AppHeader } from "@/components/layout/app-header";
import { FormAlert } from "@/components/auth/fields";
import { ResumeEditor } from "@/components/resume/editor/resume-editor";

export async function generateMetadata({ params }: PageProps<"/[lang]/resumes/[id]/edit">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).editor.steps[0], robots: { index: false } };
}

export default async function EditResumePage({ params }: PageProps<"/[lang]/resumes/[id]/edit">) {
  const { lang, dict } = await resolveLang(params);
  const { id } = await params;
  await requireUser(lang, `/resumes/${id}/edit`);
  const [found, templates] = await Promise.all([getResumeDoc(id), getTemplates()]);

  return (
    <>
      <AppHeader lang={lang} dict={dict} active="resumes" />
      <main className="flex-1">
        {found ? (
          <ResumeEditor
            lang={lang}
            t={dict.editor}
            exportT={dict.export}
            resumeId={id}
            initialDoc={found.doc}
            templates={templates.map((t) => ({ id: t.id, slug: t.slug, name: lang === "ar" ? t.name_ar : t.name_en, config: t.config }))}
            save={saveResume}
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
