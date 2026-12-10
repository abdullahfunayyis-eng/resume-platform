"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import {
  blank,
  LANGUAGE_LEVELS,
  move,
  resumeDocSchema,
  SKILL_CATEGORIES,
  type Certification,
  type Education,
  type Experience,
  type LanguageItem,
  type Project,
  type ResumeDoc,
  type SectionKey,
  type Skill,
  type SkillCategory,
} from "@/lib/resume/schema";
import { resumeLabels } from "@/lib/resume/labels";
import type { RenderConfig } from "@/components/resume/resume-document";
import { ResumeSheet } from "@/components/resume/resume-sheet";
import { ExportButtons } from "@/components/resume/export-buttons";
import { Checkbox, IconButton, Input, Select, TextArea } from "./fields";
import { ListEditor, newKey, withKeys, type Keyed } from "./list-editor";
import { useAutosave, type SaveStatus } from "./use-autosave";
import { AssistantNotice, BulletsAssist, SkillsAssist, SummaryAssist, type AssistApi } from "./assist";

export type EditorTemplate = { id: string; slug: string; name: string; config: RenderConfig & { sectionOrder: SectionKey[] } };

type EditorDoc = Omit<ResumeDoc, "experience" | "education" | "skills" | "certifications" | "languages" | "projects"> & {
  experience: Keyed<Experience>[];
  education: Keyed<Education>[];
  skills: Keyed<Skill>[];
  certifications: Keyed<Certification>[];
  languages: Keyed<LanguageItem>[];
  projects: Keyed<Project>[];
};

type SaveFn = (id: string, doc: unknown) => Promise<{ ok: true; savedAt: string } | { ok: false; error: string }>;

const TOTAL = 8;
const monthValue = (d: string) => d.slice(0, 7); // "2021-03-01" -> "2021-03" for <input type=month>
const digits = (v: string, max: number) => v.replace(/[^\d.]/g, "").slice(0, max);

export function ResumeEditor({
  lang,
  t,
  exportT,
  resumeId,
  initialDoc,
  templates,
  save,
  assistT,
  assistStatus,
  assistSummary,
  assistBullets,
  assistSkills,
  setAiConsent,
}: {
  lang: Locale;
  t: Dictionary["editor"];
  /** Assistant (optional). Passed as separate props so each server action is a direct reference. */
  assistT?: Dictionary["assistant"];
  assistStatus?: AssistApi["status"];
  assistSummary?: AssistApi["summary"];
  assistBullets?: AssistApi["bullets"];
  assistSkills?: AssistApi["skills"];
  setAiConsent?: AssistApi["setConsent"];
  exportT?: Dictionary["export"];
  resumeId: string;
  initialDoc: ResumeDoc;
  templates: EditorTemplate[];
  save: SaveFn;
}) {
  const [doc, setDoc] = useState<EditorDoc>(() => ({
    ...initialDoc,
    experience: withKeys(initialDoc.experience),
    education: withKeys(initialDoc.education),
    skills: withKeys(initialDoc.skills),
    certifications: withKeys(initialDoc.certifications),
    languages: withKeys(initialDoc.languages),
    projects: withKeys(initialDoc.projects),
  }));
  const [step, setStep] = useState(0);
  const [showPreview, setShowPreview] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  // Recreated each render, so a click always sends the document as the user sees it.
  const getDoc = () => doc;
  const A =
    assistT && assistStatus && assistSummary && assistBullets && assistSkills && setAiConsent
      ? { api: { status: assistStatus, summary: assistSummary, bullets: assistBullets, skills: assistSkills, setConsent: setAiConsent }, t: assistT, getDoc }
      : null;

  const patch = useCallback((p: Partial<EditorDoc>) => setDoc((d) => ({ ...d, ...p })), []);
  const setPersonal = (p: Partial<ResumeDoc["personal"]>) => setDoc((d) => ({ ...d, personal: { ...d.personal, ...p } }));

  const saveDoc = useCallback((value: EditorDoc) => save(resumeId, value), [save, resumeId]);
  const validate = useCallback((value: EditorDoc) => resumeDocSchema.safeParse(value).success, []);
  const { status, flush } = useAutosave(doc, saveDoc, { validate });

  const template = templates.find((x) => x.id === doc.template_id) ?? templates[0];
  const config: RenderConfig = template?.config ?? { accent: "#0f1f3d", headingStyle: "underline", density: "normal" };
  // Preview uses the parsed (clean) document so it matches what is saved.
  const previewDoc = useMemo(() => {
    const r = resumeDocSchema.safeParse(doc);
    return r.success ? r.data : (doc as unknown as ResumeDoc);
  }, [doc]);

  const goto = (n: number) => {
    void flush();
    setStep(Math.max(0, Math.min(TOTAL - 1, n)));
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const L = { remove: t.remove, moveUp: t.moveUp, moveDown: t.moveDown, confirmRemove: t.confirmRemove };
  const f = t.fields;

  const steps: ReactNode[] = [
    // 1. Personal
    <div key="s1" className="grid gap-4 sm:grid-cols-2">
      <Select
        className="sm:col-span-2"
        label={t.resumeLanguage}
        value={doc.locale}
        onValue={(v) => patch({ locale: v })}
        options={[
          { value: "ar", label: "العربية" },
          { value: "en", label: "English" },
        ]}
      />
      <p className="-mt-2 text-xs text-muted sm:col-span-2">{t.resumeLanguageHint}</p>
      <Input className="sm:col-span-2" label={f.full_name} value={doc.personal.full_name} onValue={(v) => setPersonal({ full_name: v })} autoComplete="name" maxLength={120} />
      <Input label={f.email} type="email" dir="ltr" inputMode="email" autoComplete="email" value={doc.personal.email} onValue={(v) => setPersonal({ email: v })} maxLength={254} />
      <Input label={f.phone} type="tel" dir="ltr" inputMode="tel" autoComplete="tel" hint={t.hints.phone} value={doc.personal.phone} onValue={(v) => setPersonal({ phone: v })} maxLength={40} />
      <Input label={f.city} value={doc.personal.city} onValue={(v) => setPersonal({ city: v })} maxLength={80} />
      <Input label={f.country} value={doc.personal.country} onValue={(v) => setPersonal({ country: v })} maxLength={80} />
      <Input label={f.linkedin_url} type="url" dir="ltr" inputMode="url" placeholder="linkedin.com/in/..." value={doc.personal.linkedin_url} onValue={(v) => setPersonal({ linkedin_url: v })} maxLength={300} />
      <Input label={f.portfolio_url} type="url" dir="ltr" inputMode="url" value={doc.personal.portfolio_url} onValue={(v) => setPersonal({ portfolio_url: v })} maxLength={300} />
    </div>,

    // 2. Objective
    <div key="s2" className="grid gap-4 sm:grid-cols-2">
      <Input className="sm:col-span-2" label={f.target_job_title} value={doc.target_job_title} onValue={(v) => patch({ target_job_title: v })} maxLength={150} />
      <Input label={f.career_field} value={doc.career_field} onValue={(v) => patch({ career_field: v })} maxLength={120} />
      <Input
        label={f.years_of_experience}
        inputMode="decimal"
        dir="ltr"
        hint={t.hints.years}
        invalid={!!doc.years_of_experience && !(/^\d{1,2}(\.\d)?$/.test(doc.years_of_experience) && +doc.years_of_experience <= 60)}
        value={doc.years_of_experience}
        onValue={(v) => patch({ years_of_experience: digits(v, 4) })}
      />
      <TextArea className="sm:col-span-2" rows={6} label={f.professional_summary} hint={t.hints.summary} value={doc.professional_summary} onValue={(v) => patch({ professional_summary: v })} maxLength={3000} />
      {A && (
        <div className="space-y-3 sm:col-span-2">
          <SummaryAssist {...A} current={doc.professional_summary} onApply={(v) => patch({ professional_summary: v.slice(0, 3000) })} />
          <AssistantNotice api={A.api} t={A.t} />
        </div>
      )}
    </div>,

    // 3. Experience
    <ListEditor<Experience>
      key="s3"
      items={doc.experience}
      onChange={(experience) => patch({ experience })}
      make={blank.experience}
      title={(e) => [e.job_title, e.company].filter(Boolean).join(" — ") || t.newEntry.experience}
      addLabel={t.add.experience}
      emptyText={t.empty.experience}
      labels={L}
      fields={(e, up) => (
        <>
          <Input label={f.job_title} value={e.job_title} onValue={(v) => up({ job_title: v })} maxLength={150} />
          <Input label={f.company} value={e.company} onValue={(v) => up({ company: v })} maxLength={150} />
          <Input label={f.location} value={e.location} onValue={(v) => up({ location: v })} maxLength={120} />
          <div className="hidden sm:block" />
          <Input label={f.start_date} type="month" dir="ltr" value={monthValue(e.start_date)} onValue={(v) => up({ start_date: v })} />
          <Input label={f.end_date} type="month" dir="ltr" disabled={e.is_current} value={e.is_current ? "" : monthValue(e.end_date)} onValue={(v) => up({ end_date: v })} />
          <div className="sm:col-span-2">
            <Checkbox label={f.is_current} checked={e.is_current} onChecked={(v) => up({ is_current: v, ...(v ? { end_date: "" } : {}) })} />
          </div>
          <TextArea className="sm:col-span-2" rows={5} label={f.responsibilities} hint={t.hints.responsibilities} value={e.responsibilities} onValue={(v) => up({ responsibilities: v })} maxLength={5000} />
          {A && (
            <div className="sm:col-span-2">
              <BulletsAssist {...A} text={e.responsibilities} onApply={(v) => up({ responsibilities: v.slice(0, 5000) })} />
            </div>
          )}
          <TextArea className="sm:col-span-2" rows={3} label={f.achievements} hint={t.hints.achievements} value={e.achievements} onValue={(v) => up({ achievements: v })} maxLength={5000} />
          {A && (
            <div className="sm:col-span-2">
              <BulletsAssist {...A} text={e.achievements} onApply={(v) => up({ achievements: v.slice(0, 5000) })} />
            </div>
          )}
        </>
      )}
    />,

    // 4. Education
    <ListEditor<Education>
      key="s4"
      items={doc.education}
      onChange={(education) => patch({ education })}
      make={blank.education}
      title={(e) => [e.degree, e.institution].filter(Boolean).join(" — ") || t.newEntry.education}
      addLabel={t.add.education}
      emptyText={t.empty.education}
      labels={L}
      fields={(e, up) => (
        <>
          <Input className="sm:col-span-2" label={f.institution} value={e.institution} onValue={(v) => up({ institution: v })} maxLength={150} />
          <Input label={f.major} value={e.major} onValue={(v) => up({ major: v })} maxLength={150} />
          <Input label={f.degree} value={e.degree} onValue={(v) => up({ degree: v })} maxLength={100} />
          <Input
            label={f.graduation_year}
            inputMode="numeric"
            dir="ltr"
            placeholder="2020"
            invalid={!!e.graduation_year && !(/^\d{4}$/.test(e.graduation_year) && +e.graduation_year >= 1950 && +e.graduation_year <= 2100)}
            value={e.graduation_year}
            onValue={(v) => up({ graduation_year: v.replace(/\D/g, "").slice(0, 4) })}
          />
          <TextArea className="sm:col-span-2" rows={2} label={f.details} value={e.details} onValue={(v) => up({ details: v })} maxLength={2000} />
        </>
      )}
    />,

    // 5. Skills
    <div key="s5" className="space-y-5">
      {A && (
        <SkillsAssist
          {...A}
          onAdd={(list) =>
            setDoc((d) => {
              const have = new Set(d.skills.map((s) => s.name.trim().toLowerCase()));
              const fresh = list.filter((x) => !have.has(x.name.toLowerCase())).map((x) => ({ name: x.name.slice(0, 80), category: x.category, _k: newKey() }));
              return { ...d, skills: [...d.skills, ...fresh].slice(0, 120) };
            })
          }
        />
      )}
      {SKILL_CATEGORIES.map((cat) => (
        <SkillGroup
          key={cat}
          title={t.skillCategories[cat]}
          addLabel={t.add.skill}
          placeholder={t.skillPlaceholder}
          emptyText={t.empty.skill}
          removeLabel={t.remove}
          items={doc.skills.filter((s) => s.category === cat)}
          onAdd={(names) =>
            setDoc((d) => {
              const existing = new Set(d.skills.filter((s) => s.category === cat).map((s) => s.name.toLowerCase()));
              const fresh = names.filter((n) => {
                const k = n.toLowerCase();
                if (existing.has(k)) return false;
                existing.add(k);
                return true;
              });
              return { ...d, skills: [...d.skills, ...fresh.map((name) => ({ name, category: cat, _k: newKey() }))] };
            })
          }
          onRemove={(k) => setDoc((d) => ({ ...d, skills: d.skills.filter((s) => s._k !== k) }))}
          category={cat}
        />
      ))}
    </div>,

    // 6. Certifications + projects
    <div key="s6" className="space-y-8">
      <div>
        <h3 className="mb-3 font-semibold text-navy-900">{t.certificationsTitle}</h3>
        <ListEditor<Certification>
          items={doc.certifications}
          onChange={(certifications) => patch({ certifications })}
          make={blank.certification}
          title={(c) => c.name || t.newEntry.certification}
          addLabel={t.add.certification}
          emptyText={t.empty.certification}
          labels={L}
          fields={(c, up) => (
            <>
              <Input className="sm:col-span-2" label={f.cert_name} value={c.name} onValue={(v) => up({ name: v })} maxLength={200} />
              <Input label={f.issuer} value={c.issuer} onValue={(v) => up({ issuer: v })} maxLength={150} />
              <Input label={f.issued_on} type="month" dir="ltr" value={monthValue(c.issued_on)} onValue={(v) => up({ issued_on: v })} />
            </>
          )}
        />
      </div>
      <div>
        <h3 className="mb-3 font-semibold text-navy-900">{t.projectsTitle}</h3>
        <ListEditor<Project>
          items={doc.projects}
          onChange={(projects) => patch({ projects })}
          make={blank.project}
          title={(p) => p.name || t.newEntry.project}
          addLabel={t.add.project}
          emptyText={t.empty.project}
          labels={L}
          fields={(p, up) => (
            <>
              <Input label={f.project_name} value={p.name} onValue={(v) => up({ name: v })} maxLength={150} />
              <Input label={f.role} value={p.role} onValue={(v) => up({ role: v })} maxLength={120} />
              <Input className="sm:col-span-2" label={f.url} type="url" dir="ltr" inputMode="url" value={p.url} onValue={(v) => up({ url: v })} maxLength={300} />
              <TextArea className="sm:col-span-2" rows={3} label={f.description} hint={t.hints.responsibilities} value={p.description} onValue={(v) => up({ description: v })} maxLength={3000} />
            </>
          )}
        />
      </div>
    </div>,

    // 7. Languages
    <ListEditor<LanguageItem>
      key="s7"
      items={doc.languages}
      onChange={(languages) => patch({ languages })}
      make={blank.language}
      title={(l) => l.language || t.newEntry.language}
      addLabel={t.add.language}
      emptyText={t.empty.language}
      labels={L}
      fields={(l, up) => (
        <>
          <Input label={f.language} value={l.language} onValue={(v) => up({ language: v })} maxLength={60} />
          <Select
            label={f.proficiency}
            value={l.proficiency}
            onValue={(v) => up({ proficiency: v })}
            options={LANGUAGE_LEVELS.map((lv) => ({ value: lv, label: t.levels[lv] }))}
          />
        </>
      )}
    />,

    // 8. Template, order, preview
    <div key="s8" className="space-y-8">
      <Input label={t.resumeTitle} value={doc.title} onValue={(v) => patch({ title: v })} maxLength={120} invalid={!doc.title.trim()} />
      <div>
        <h3 className="mb-3 font-semibold text-navy-900">{t.template}</h3>
        <div role="radiogroup" aria-label={t.template} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {templates.map((tpl) => {
            const selected = tpl.id === template?.id;
            return (
              <button
                key={tpl.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => patch({ template_id: tpl.id })}
                className={`flex min-h-14 items-center gap-2 rounded-xl border px-3 py-2 text-start text-sm font-medium ${
                  selected ? "border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-100" : "border-line bg-white text-navy-900 hover:bg-surface"
                }`}
              >
                <span aria-hidden className="h-4 w-4 shrink-0 rounded-full" style={{ background: tpl.config.accent }} />
                {tpl.name}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <h3 className="font-semibold text-navy-900">{t.sectionOrder}</h3>
        <p className="mb-3 text-xs text-muted">{t.sectionOrderHint}</p>
        <ol className="space-y-2">
          {doc.section_order.map((key, i) => (
            <li key={key} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-4 py-2">
              <span className="text-sm font-medium text-navy-900">
                {i + 1}. {resumeLabels[doc.locale].sections[key]}
              </span>
              <span className="flex gap-1.5">
                <IconButton label={t.moveUp} onClick={() => patch({ section_order: move(doc.section_order, i, i - 1) })} disabled={i === 0}>
                  ↑
                </IconButton>
                <IconButton
                  label={t.moveDown}
                  onClick={() => patch({ section_order: move(doc.section_order, i, i + 1) })}
                  disabled={i === doc.section_order.length - 1}
                >
                  ↓
                </IconButton>
              </span>
            </li>
          ))}
        </ol>
        {template && (
          <button
            type="button"
            onClick={() => patch({ section_order: [...template.config.sectionOrder] })}
            className="mt-3 text-sm font-semibold text-brand-700 hover:underline"
          >
            {t.useRecommended}
          </button>
        )}
      </div>
      {exportT && (
        <div className="rounded-xl border border-brand-100 bg-brand-50 p-4">
          <h3 className="mb-3 font-semibold text-navy-900">{exportT.title}</h3>
          <ExportButtons resumeId={resumeId} resumeLocale={doc.locale} t={exportT} beforeDownload={flush} />
        </div>
      )}
      <div className="lg:hidden">
        <h3 className="mb-3 font-semibold text-navy-900">{t.preview}</h3>
        <FitSheet doc={previewDoc} config={config} />
      </div>
    </div>,
  ];

  return (
    <div ref={topRef} className="mx-auto w-full max-w-7xl scroll-mt-16 px-4 pb-28 pt-6 lg:pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/${lang}/resumes`} className="text-sm font-medium text-brand-700 hover:underline">
          {lang === "ar" ? "→" : "←"} {t.backToList}
        </Link>
        <StatusPill status={status} t={t} />
      </div>

      {/* Step chips */}
      <nav aria-label={t.stepOf.replace("{n}", String(step + 1)).replace("{total}", String(TOTAL))} className="-mx-4 mt-4 overflow-x-auto px-4">
        <ol className="flex min-w-max gap-2">
          {t.steps.map((label, i) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => goto(i)}
                aria-current={i === step ? "step" : undefined}
                className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${
                  i === step ? "border-navy-900 bg-navy-900 text-white" : "border-line bg-white text-navy-800 hover:bg-surface"
                }`}
              >
                <span className={`grid h-5 w-5 place-items-center rounded-full text-xs ${i === step ? "bg-white text-navy-900" : "bg-surface"}`}>{i + 1}</span>
                {label}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <section aria-labelledby="step-title" className="min-w-0">
          <p className="text-xs font-medium text-muted">{t.stepOf.replace("{n}", String(step + 1)).replace("{total}", String(TOTAL))}</p>
          <h1 id="step-title" className="mt-1 text-2xl font-bold text-navy-900">{t.steps[step]}</h1>
          <p className="mb-6 mt-1 text-sm text-muted">{t.stepDescriptions[step]}</p>
          <div>{steps[step]}</div>

          <div className="mt-8 hidden items-center justify-between gap-3 lg:flex">
            <button type="button" onClick={() => goto(step - 1)} disabled={step === 0} className="rounded-lg border border-line px-5 py-2.5 text-sm font-semibold text-navy-900 hover:bg-surface disabled:opacity-40">
              {t.back}
            </button>
            {step < TOTAL - 1 ? (
              <button type="button" onClick={() => goto(step + 1)} className="rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
                {t.next}
              </button>
            ) : (
              <Link href={`/${lang}/resumes`} onClick={() => void flush()} className="rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
                {t.finish}
              </Link>
            )}
          </div>
        </section>

        <aside className="hidden min-w-0 lg:block" aria-label={t.preview}>
          <div className="sticky top-20">
            <p className="mb-2 text-xs text-muted">{t.previewNote}</p>
            <div className="max-h-[calc(100vh-7rem)] overflow-auto rounded-xl bg-surface p-3">
              <FitSheet doc={previewDoc} config={config} />
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile bottom bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:hidden" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="mx-auto flex max-w-xl items-center gap-2">
          <button type="button" onClick={() => goto(step - 1)} disabled={step === 0} className="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-navy-900 disabled:opacity-40">
            {t.back}
          </button>
          <button type="button" onClick={() => setShowPreview(true)} className="flex-1 rounded-lg border border-line px-3 py-2.5 text-sm font-semibold text-navy-900">
            {t.preview}
          </button>
          {step < TOTAL - 1 ? (
            <button type="button" onClick={() => goto(step + 1)} className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white">
              {t.next}
            </button>
          ) : (
            <Link href={`/${lang}/resumes`} onClick={() => void flush()} className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white">
              {t.finish}
            </Link>
          )}
        </div>
      </div>

      {showPreview && (
        <div role="dialog" aria-modal="true" aria-label={t.preview} className="fixed inset-0 z-50 flex flex-col bg-surface lg:hidden">
          <div className="flex items-center justify-between border-b border-line bg-white px-4 py-3">
            <span className="font-semibold text-navy-900">{t.preview}</span>
            <button type="button" onClick={() => setShowPreview(false)} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy-900">
              {t.closePreview}
            </button>
          </div>
          <div className="flex-1 overflow-auto p-3">
            <FitSheet doc={previewDoc} config={config} />
          </div>
        </div>
      )}
    </div>
  );
}

/** Scales the A4 sheet to the available width. */
function FitSheet({ doc, config }: { doc: ResumeDoc; config: RenderConfig }) {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.45);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setZoom(Math.min(1, entry.contentRect.width / 794)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="w-full">
      <ResumeSheet doc={doc} config={config} zoom={zoom} />
    </div>
  );
}

function StatusPill({ status, t }: { status: SaveStatus; t: Dictionary["editor"] }) {
  const map: Record<SaveStatus, { text: string; cls: string }> = {
    saved: { text: t.status.saved, cls: "bg-emerald-50 text-emerald-800" },
    unsaved: { text: t.status.unsaved, cls: "bg-surface text-muted" },
    saving: { text: t.status.saving, cls: "bg-brand-50 text-brand-700" },
    error: { text: t.status.error, cls: "bg-red-50 text-red-800" },
    invalid: { text: t.status.invalid, cls: "bg-amber-50 text-amber-900" },
  };
  const s = map[status];
  return (
    <span role="status" aria-live="polite" className={`rounded-full px-3 py-1 text-xs font-semibold ${s.cls}`}>
      {status === "saved" ? "✓ " : ""}
      {s.text}
    </span>
  );
}

function SkillGroup({
  title,
  addLabel,
  placeholder,
  emptyText,
  removeLabel,
  items,
  onAdd,
  onRemove,
  category,
}: {
  title: string;
  addLabel: string;
  placeholder: string;
  emptyText: string;
  removeLabel: string;
  items: Keyed<Skill>[];
  onAdd: (names: string[]) => void;
  onRemove: (key: string) => void;
  category: SkillCategory;
}) {
  const [value, setValue] = useState("");
  const add = () => {
    const names = value
      .split(/[,،\n]/)
      .map((s) => s.trim().slice(0, 80))
      .filter(Boolean);
    if (!names.length) return;
    onAdd(names);
    setValue("");
  };
  const inputId = `skill-${category}`;
  return (
    <fieldset className="rounded-xl border border-line bg-white p-4 shadow-sm">
      <legend className="px-1 font-semibold text-navy-900">{title}</legend>
      <div className="mt-2 flex gap-2">
        <label htmlFor={inputId} className="sr-only">{title}</label>
        <input
          id={inputId}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          maxLength={200}
          className="block w-full min-w-0 rounded-lg border border-line px-3.5 py-2.5 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
        />
        <button type="button" onClick={add} className="shrink-0 rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800">
          {addLabel}
        </button>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{emptyText}</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {items.map((s) => (
            <li key={s._k} className="flex items-center gap-1 rounded-full bg-brand-50 py-1 pe-1 ps-3 text-sm text-navy-900">
              {s.name}
              <button
                type="button"
                onClick={() => onRemove(s._k)}
                aria-label={`${removeLabel}: ${s.name}`}
                className="grid h-7 w-7 place-items-center rounded-full text-navy-800 hover:bg-white"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
