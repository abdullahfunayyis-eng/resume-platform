export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { resolveLang } from "@/i18n/page-helpers";
import { InterviewPrep } from "@/components/interview/interview-prep";
import { harnessPrepare } from "./actions";

/** Local browser-test harness for interview prep. Disabled unless E2E_HARNESS=1. */
export default async function InterviewHarness({ params }: PageProps<"/[lang]/dev/interview-harness">) {
  if (process.env.E2E_HARNESS !== "1") notFound();
  const { lang, dict } = await resolveLang(params);
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">{dict.interview.title}</h1>
      <InterviewPrep lang={lang} t={dict.interview} resumes={[{ id: "00000000-0000-4000-8000-0000000000aa", title: "سيرتي" }]} initial={{}} prepare={harnessPrepare} />
    </main>
  );
}
