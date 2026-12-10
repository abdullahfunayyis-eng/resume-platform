export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { resolveLang } from "@/i18n/page-helpers";
import { emptyDoc } from "@/lib/resume/schema";
import { toTemplateConfig } from "@/lib/resume/queries";
import { ResumeEditor } from "@/components/resume/editor/resume-editor";
import { harnessSave } from "./actions";
import { harnessAssistBullets, harnessAssistSkills, harnessAssistSummary, harnessSetConsent } from "./assist-actions";

/** Local browser-test harness for the editor. Disabled unless E2E_HARNESS=1. */
export default async function EditorHarness({ params }: PageProps<"/[lang]/dev/editor-harness">) {
  if (process.env.E2E_HARNESS !== "1") notFound();
  const { lang, dict } = await resolveLang(params);
  const templates = [
    { id: "00000000-0000-4000-8000-000000000101", slug: "general-professional", name: "General", config: toTemplateConfig({ accent: "#0f1f3d", headingStyle: "bar" }) },
    { id: "00000000-0000-4000-8000-000000000102", slug: "technical", name: "Technical", config: toTemplateConfig({ accent: "#1f5ad6", headingStyle: "caps", density: "compact", sectionOrder: ["summary", "skills", "experience"] }) },
  ];
  const doc = { ...emptyDoc(lang, "Test"), template_id: templates[0].id };
  return (
    <ResumeEditor lang={lang} t={dict.editor} exportT={dict.export} resumeId="00000000-0000-4000-8000-0000000000ff" initialDoc={doc} templates={templates} save={harnessSave}
      assistT={dict.assistant}
      assistStatus={{ provider: false }}
      assistSummary={harnessAssistSummary}
      assistBullets={harnessAssistBullets}
      assistSkills={harnessAssistSkills}
      setAiConsent={harnessSetConsent}
    />
  );
}
