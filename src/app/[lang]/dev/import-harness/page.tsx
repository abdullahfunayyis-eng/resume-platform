export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { resolveLang } from "@/i18n/page-helpers";
import { ImportFlow } from "@/components/import/import-flow";
import { harnessCreateImported, harnessPreviewImport } from "./actions";

/** Local browser-test harness for the import flow. Disabled unless E2E_HARNESS=1. */
export default async function ImportHarness({ params }: PageProps<"/[lang]/dev/import-harness">) {
  if (process.env.E2E_HARNESS !== "1") notFound();
  const { lang, dict } = await resolveLang(params);
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold">{dict.import.title}</h1>
      <ImportFlow lang={lang} t={dict.import} levels={dict.editor.levels} preview={harnessPreviewImport} create={harnessCreateImported} />
    </main>
  );
}
