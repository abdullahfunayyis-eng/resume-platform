import type { Metadata } from "next";
import Link from "next/link";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveLang } from "@/i18n/page-helpers";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getAnalysis } from "@/lib/ats/queries";
import { getResumeDoc, listResumes } from "@/lib/resume/queries";
import { tailorPlan, type Proposal } from "@/lib/assistant/tailor";
import { isBlankEntry } from "@/lib/resume/schema";
import { applyTailoring } from "@/lib/assistant/actions";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FormAlert } from "@/components/auth/fields";
import { ScoreBadge } from "@/components/ats/score";
import { buttonClasses } from "@/components/ui/button-link";

export async function generateMetadata({ params }: PageProps<"/[lang]/ats/[id]/tailor">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: (await getDictionary(lang)).tailor.title, robots: { index: false } };
}

export default async function TailorPage({ params, searchParams }: PageProps<"/[lang]/ats/[id]/tailor">) {
  const { lang, dict } = await resolveLang(params);
  const { id } = await params;
  const sp = await searchParams;
  await requireUser(lang, `/ats/${id}/tailor`);
  const t = dict.tailor;
  const to = lang === "ar" ? "←" : "→";
  const backArrow = lang === "ar" ? "→" : "←";
  const analysis = await getAnalysis(id);
  const supabase = await createClient();
  const jd = analysis?.job_description_id
    ? (await supabase.from("job_descriptions").select("id, content, title").eq("id", analysis.job_description_id).maybeSingle()).data
    : null;
  const resumeId = typeof sp.resume === "string" && /^[0-9a-f-]{36}$/i.test(sp.resume) ? sp.resume : analysis?.resume_id ?? null;

  const shell = (body: React.ReactNode) => (
    <>
      <AppHeader lang={lang} dict={dict} active="ats" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <Link href={`/${lang}/ats/${id}`} className="text-sm font-medium text-brand-700 hover:underline">
          {backArrow} {dict.ats.report.title}
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-navy-900 sm:text-3xl">{t.title}</h1>
        {body}
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );

  if (!analysis || !jd) return shell(<div className="mt-6"><FormAlert tone="error">{analysis ? t.noJob : dict.ats.report.notFound}</FormAlert></div>);

  const source = resumeId ? await getResumeDoc(resumeId) : null;
  if (!source) {
    const resumes = await listResumes();
    return shell(
      <div className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-sm">
        {resumes.length === 0 ? (
          <>
            <p className="text-sm text-navy-800">{t.noResumes}</p>
            <Link href={`/${lang}/resumes`} className={`${buttonClasses("primary")} mt-4`}>{dict.letters.createResume}</Link>
          </>
        ) : (
          <form method="get" className="space-y-4">
            <p className="text-sm text-navy-800">{t.pickResume}</p>
            <select name="resume" className="block w-full rounded-lg border border-line bg-white px-3.5 py-2.5" aria-label={dict.letters.resume}>
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>{r.title}</option>
              ))}
            </select>
            <button type="submit" className={buttonClasses("primary")}>{t.choose}</button>
          </form>
        )}
      </div>,
    );
  }

  // A resume with no experience and no summary has nothing of the user's to tailor:
  // offering only the job's own skills would push them to claim things they may not have.
  const hasContent = source.doc.experience.some((e) => !isBlankEntry(e)) || source.doc.professional_summary.trim().length > 0;
  if (!hasContent) {
    return shell(
      <div className="mt-6 space-y-4">
        <FormAlert tone="info">{t.thin}</FormAlert>
        <Link href={`/${lang}/resumes/${resumeId}/edit`} className={buttonClasses("primary")}>{t.editThin}</Link>
      </div>,
    );
  }

  const plan = tailorPlan(source.doc, jd.content, jd.title ?? undefined);
  const by = (k: Proposal["kind"]) => plan.proposals.filter((p) => p.kind === k);
  const err = sp.error === "none" ? t.errorNone : sp.error === "save" ? t.errorSave : null;
  return shell(
    <>
      <p className="mt-1 text-sm text-muted">{t.subtitle}</p>
      <div className="mt-5 flex items-center gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm">
        <ScoreBadge score={plan.scoreBefore} />
        <div className="min-w-0 text-sm">
          <p className="text-muted">{t.currentScore}</p>
          <p className="truncate font-semibold text-navy-900">{source.doc.title}{plan.jobTitle ? ` ${to} ${plan.jobTitle}` : ""}</p>
        </div>
      </div>
      {err && <div className="mt-4"><FormAlert tone="error">{err}</FormAlert></div>}

      {plan.proposals.length === 0 ? (
        <div className="mt-6"><FormAlert tone="info">{t.nothing}</FormAlert></div>
      ) : (
        <form action={applyTailoring} className="pb-10">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="resumeId" value={resumeId!} />
          <input type="hidden" name="jobId" value={jd.id} />
          <input type="hidden" name="analysisId" value={id} />

          {by("summary").map((p) =>
            p.kind === "summary" ? (
              <Group key={p.id} title={t.groups.summary} hint={t.summaryHint}>
                <Check p={p}>
                  <span className="block text-xs font-semibold text-muted">{t.before}</span>
                  <span dir="auto" className="block text-muted">{p.before || t.empty}</span>
                  <span className="mt-2 block text-xs font-semibold text-brand-700">{t.after}</span>
                  <span dir="auto" className="block text-navy-900">{p.after}</span>
                </Check>
              </Group>
            ) : null,
          )}

          {by("own_skill").length > 0 && (
            <Group title={t.groups.own} hint={t.ownHint}>
              <div className="grid gap-2 sm:grid-cols-2">
                {by("own_skill").map((p) => p.kind === "own_skill" && <Check key={p.id} p={p}><span dir="auto">{p.skill.name}</span></Check>)}
              </div>
            </Group>
          )}

          {by("reorder_skills").map((p) =>
            p.kind === "reorder_skills" ? (
              <Group key={p.id} title={t.groups.reorder} hint={t.reorderHint}>
                <Check p={p}>
                  <span dir="auto" className="block text-navy-900">{p.after.join(lang === "ar" ? "، " : ", ")}</span>
                </Check>
              </Group>
            ) : null,
          )}

          {by("job_skill").length > 0 && (
            <Group title={t.groups.job} hint={t.jobHint} warn>
              <div className="grid gap-2 sm:grid-cols-2">
                {by("job_skill").map((p) => p.kind === "job_skill" && <Check key={p.id} p={p}><span dir="auto">{p.skill.name}</span></Check>)}
              </div>
            </Group>
          )}

          {by("title").map((p) =>
            p.kind === "title" ? (
              <Group key={p.id} title={t.groups.title} hint={t.titleHint} warn>
                <Check p={p}>
                  <span dir="auto" className="text-muted">{p.before || t.empty}</span> {to} <span dir="auto" className="font-semibold text-navy-900">{p.after}</span>
                </Check>
              </Group>
            ) : null,
          )}

          <label className="mt-8 flex items-start gap-3 text-sm text-navy-800">
            <input type="checkbox" name="asCopy" value="1" defaultChecked className="mt-0.5 h-4 w-4 accent-brand-600" />
            {t.asCopy}
          </label>
          <button type="submit" className={`${buttonClasses("primary")} mt-4 w-full sm:w-auto`}>{t.apply}</button>
        </form>
      )}
    </>,
  );
}

function Check({ p, children }: { p: Proposal; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-white p-4 hover:bg-surface/60">
      <input type="checkbox" name="p" value={p.id} defaultChecked={p.defaultOn} className="mt-1 h-4 w-4 shrink-0 accent-brand-600" />
      <span className="min-w-0 flex-1 text-sm">{children}</span>
    </label>
  );
}

function Group({ title, hint, children, warn }: { title: string; hint: string; children: React.ReactNode; warn?: boolean }) {
  return (
    <fieldset className="mt-6">
      <legend className="font-semibold text-navy-900">{title}</legend>
      <p className={`mt-0.5 text-xs ${warn ? "text-amber-800" : "text-muted"}`}>{hint}</p>
      <div className="mt-3 space-y-2">{children}</div>
    </fieldset>
  );
}
