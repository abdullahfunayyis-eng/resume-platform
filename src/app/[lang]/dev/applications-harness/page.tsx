export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { resolveLang } from "@/i18n/page-helpers";
import { ApplicationForm } from "@/components/applications/application-form";
import { StatusSelect } from "@/components/applications/status-select";
import { DueLabel } from "@/components/applications/due-label";
import { harnessSaveApplication, harnessSetStatus } from "./actions";
import { riyadhDate } from "@/lib/applications/schema";

/** yyyy-mm-dd, `d` days from now (test fixture). */
function iso(d: number) {
  return riyadhDate(d);
}

/** Local browser-test harness for the application tracker UI. Disabled unless E2E_HARNESS=1. */
export default async function ApplicationsHarness({ params }: PageProps<"/[lang]/dev/applications-harness">) {
  if (process.env.E2E_HARNESS !== "1") notFound();
  const { lang, dict } = await resolveLang(params);
  const t = dict.applications;
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap gap-2" data-testid="due">
        <DueLabel date={iso(-2)} t={t} />
        <DueLabel date={iso(0)} t={t} />
        <DueLabel date={iso(3)} t={t} />
      </div>
      <div data-testid="status"><StatusSelect id="00000000-0000-4000-8000-000000000001" value="applied" t={t} change={harnessSetStatus} /></div>
      <ApplicationForm lang={lang} t={t} action={harnessSaveApplication} initial={{ status: "applied" }} resumes={[{ id: "00000000-0000-4000-8000-0000000000aa", title: "سيرتي" }]} letters={[]} />
    </main>
  );
}
