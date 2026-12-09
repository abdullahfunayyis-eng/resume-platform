import "server-only";
import { createClient } from "@/lib/supabase/server";
import { normalizeSectionOrder, resumeDocSchema, SECTION_KEYS, type ResumeDoc, type SectionKey } from "./schema";

export type TemplateConfig = {
  accent: string;
  headingStyle: "underline" | "caps" | "bar";
  density: "compact" | "normal" | "relaxed";
  sectionOrder: SectionKey[];
};

export type TemplateRow = {
  id: string;
  slug: string;
  category: string;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
  config: TemplateConfig;
};

const DEFAULT_CONFIG: TemplateConfig = {
  accent: "#0f1f3d",
  headingStyle: "underline",
  density: "normal",
  sectionOrder: [...SECTION_KEYS],
};

export function toTemplateConfig(raw: unknown): TemplateConfig {
  const c = (raw ?? {}) as Partial<TemplateConfig>;
  const accent = typeof c.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(c.accent) ? c.accent : DEFAULT_CONFIG.accent;
  const headingStyle = c.headingStyle && ["underline", "caps", "bar"].includes(c.headingStyle) ? c.headingStyle : DEFAULT_CONFIG.headingStyle;
  const density = c.density && ["compact", "normal", "relaxed"].includes(c.density) ? c.density : DEFAULT_CONFIG.density;
  const sectionOrder = Array.isArray(c.sectionOrder) ? normalizeSectionOrder(c.sectionOrder) : DEFAULT_CONFIG.sectionOrder;
  return { accent, headingStyle, density, sectionOrder };
}

export async function getTemplates(): Promise<TemplateRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resume_templates")
    .select("id, slug, category, name_ar, name_en, description_ar, description_en, config")
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw new Error("Failed to load templates");
  return (data ?? []).map((t) => ({ ...t, config: toTemplateConfig(t.config) }));
}

export type ResumeListItem = {
  id: string;
  title: string;
  locale: "ar" | "en";
  target_job_title: string | null;
  updated_at: string;
  template_id: string | null;
};

export async function listResumes(): Promise<ResumeListItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resumes")
    .select("id, title, locale, target_job_title, updated_at, template_id")
    .order("updated_at", { ascending: false });
  if (error) throw new Error("Failed to load resumes");
  return (data ?? []) as ResumeListItem[];
}

type Positioned = { position: number };
const byPos = <T extends Positioned>(rows: T[] | null | undefined) => [...(rows ?? [])].sort((a, b) => a.position - b.position);
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));

/** Loads a resume (RLS: only the owner gets a row) as an editable document. */
export async function getResumeDoc(id: string): Promise<{ doc: ResumeDoc; updatedAt: string } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: r, error } = await supabase
    .from("resumes")
    .select(
      `id, title, locale, template_id, target_job_title, professional_summary, career_field,
       years_of_experience, section_order, updated_at,
       resume_personal_info (*),
       resume_experience (*), resume_education (*), resume_skills (*),
       resume_certifications (*), resume_languages (*), resume_projects (*)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error || !r) return null;

  const pi = Array.isArray(r.resume_personal_info) ? r.resume_personal_info[0] : r.resume_personal_info;
  const doc = resumeDocSchema.parse({
    title: r.title,
    locale: r.locale,
    template_id: r.template_id,
    target_job_title: s(r.target_job_title),
    professional_summary: s(r.professional_summary),
    career_field: s(r.career_field),
    years_of_experience: r.years_of_experience === null ? "" : String(Number(r.years_of_experience)),
    section_order: r.section_order ?? [],
    personal: {
      full_name: s(pi?.full_name),
      email: s(pi?.email),
      phone: s(pi?.phone),
      city: s(pi?.city),
      country: s(pi?.country),
      linkedin_url: s(pi?.linkedin_url),
      portfolio_url: s(pi?.portfolio_url),
    },
    experience: byPos(r.resume_experience).map((e) => ({
      company: s(e.company),
      job_title: s(e.job_title),
      location: s(e.location),
      start_date: s(e.start_date),
      end_date: s(e.end_date),
      is_current: !!e.is_current,
      responsibilities: s(e.responsibilities),
      achievements: s(e.achievements),
    })),
    education: byPos(r.resume_education).map((e) => ({
      institution: s(e.institution),
      major: s(e.major),
      degree: s(e.degree),
      graduation_year: s(e.graduation_year),
      details: s(e.details),
    })),
    skills: byPos(r.resume_skills).map((e) => ({ name: s(e.name), category: e.category })),
    certifications: byPos(r.resume_certifications).map((e) => ({
      name: s(e.name),
      issuer: s(e.issuer),
      issued_on: s(e.issued_on),
    })),
    languages: byPos(r.resume_languages).map((e) => ({ language: s(e.language), proficiency: e.proficiency })),
    projects: byPos(r.resume_projects).map((e) => ({
      name: s(e.name),
      role: s(e.role),
      description: s(e.description),
      url: s(e.url),
    })),
  });
  return { doc, updatedAt: r.updated_at };
}
