import { z } from "zod";

/** Section keys that can be reordered (personal info always comes first). */
export const SECTION_KEYS = [
  "summary",
  "experience",
  "education",
  "skills",
  "certifications",
  "languages",
  "projects",
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const SKILL_CATEGORIES = ["technical", "professional", "soft"] as const;
export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export const LANGUAGE_LEVELS = ["native", "fluent", "advanced", "intermediate", "basic"] as const;
export type LanguageLevel = (typeof LANGUAGE_LEVELS)[number];

const text = (max: number) => z.string().max(max).default("");
/** "YYYY-MM-DD", "YYYY-MM" (from <input type=month>) or "" */
const date = z
  .string()
  .default("")
  .transform((v) => (/^\d{4}-\d{2}$/.test(v) ? `${v}-01` : v))
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), { message: "invalidDate" });

export const experienceSchema = z.object({
  company: text(150),
  job_title: text(150),
  location: text(120),
  start_date: date,
  end_date: date,
  is_current: z.boolean().default(false),
  responsibilities: text(5000),
  achievements: text(5000),
});

export const educationSchema = z.object({
  institution: text(150),
  major: text(150),
  degree: text(100),
  graduation_year: z
    .union([z.string(), z.number()])
    .default("")
    .transform((v) => String(v).trim())
    .refine((v) => v === "" || (/^\d{4}$/.test(v) && +v >= 1950 && +v <= 2100), { message: "invalidYear" }),
  details: text(2000),
});

export const skillSchema = z.object({
  name: text(80),
  category: z.enum(SKILL_CATEGORIES).default("professional"),
});

export const certificationSchema = z.object({
  name: text(200),
  issuer: text(150),
  issued_on: date,
});

export const languageSchema = z.object({
  language: text(60),
  proficiency: z.enum(LANGUAGE_LEVELS).default("intermediate"),
});

export const projectSchema = z.object({
  name: text(150),
  role: text(120),
  description: text(3000),
  url: text(300),
});

export const personalSchema = z.object({
  full_name: text(120),
  email: text(254),
  phone: text(40),
  city: text(80),
  country: text(80),
  linkedin_url: text(300),
  portfolio_url: text(300),
});

export const resumeDocSchema = z.object({
  title: z.string().trim().min(1).max(120),
  locale: z.enum(["ar", "en"]),
  template_id: z.string().uuid().nullable().default(null),
  target_job_title: text(150),
  professional_summary: text(3000),
  career_field: text(120),
  years_of_experience: z
    .union([z.string(), z.number(), z.null()])
    .default("")
    .transform((v) => (v === null ? "" : String(v).trim()))
    .refine((v) => v === "" || (/^\d{1,2}(\.\d)?$/.test(v) && +v <= 60), { message: "invalidYears" }),
  section_order: z
    .array(z.enum(SECTION_KEYS))
    .default([...SECTION_KEYS])
    .transform(normalizeSectionOrder),
  personal: personalSchema.default(personalSchema.parse({})),
  experience: z.array(experienceSchema).max(30).default([]),
  education: z.array(educationSchema).max(20).default([]),
  skills: z.array(skillSchema).max(120).default([]),
  certifications: z.array(certificationSchema).max(40).default([]),
  languages: z.array(languageSchema).max(20).default([]),
  projects: z.array(projectSchema).max(30).default([]),
});

export type ResumeDoc = z.output<typeof resumeDocSchema>;
export type Experience = z.output<typeof experienceSchema>;
export type Education = z.output<typeof educationSchema>;
export type Skill = z.output<typeof skillSchema>;
export type Certification = z.output<typeof certificationSchema>;
export type LanguageItem = z.output<typeof languageSchema>;
export type Project = z.output<typeof projectSchema>;

/** Removes duplicates/unknown keys and appends any missing sections at the end. */
export function normalizeSectionOrder(order: readonly string[]): SectionKey[] {
  const seen = new Set<SectionKey>();
  for (const k of order) if ((SECTION_KEYS as readonly string[]).includes(k)) seen.add(k as SectionKey);
  for (const k of SECTION_KEYS) seen.add(k);
  return [...seen];
}

export function emptyDoc(locale: "ar" | "en", title: string): ResumeDoc {
  return resumeDocSchema.parse({ title, locale });
}

/** Builders for new list items. */
export const blank = {
  experience: (): Experience => experienceSchema.parse({}),
  education: (): Education => educationSchema.parse({}),
  skill: (category: SkillCategory): Skill => ({ name: "", category }),
  certification: (): Certification => certificationSchema.parse({}),
  language: (): LanguageItem => languageSchema.parse({}),
  project: (): Project => projectSchema.parse({}),
};

/** Moves an item in an array; returns a new array. */
export function move<T>(list: readonly T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** True when a list entry has no meaningful content (hidden from preview/export). */
export function isBlankEntry(entry: Record<string, unknown>): boolean {
  return Object.entries(entry).every(([k, v]) => {
    if (k === "category" || k === "proficiency" || k === "is_current") return true;
    return typeof v !== "string" || v.trim() === "";
  });
}
