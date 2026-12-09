import type { LanguageLevel, SectionKey, SkillCategory } from "./schema";

/**
 * Text printed INSIDE the resume. It follows the resume's own language,
 * not the interface language (an English CV can be edited in Arabic UI).
 */
export type ResumeLabels = {
  sections: Record<SectionKey, string>;
  skillCategories: Record<SkillCategory, string>;
  levels: Record<LanguageLevel, string>;
  present: string;
  yearsOfExperience: (n: string) => string;
  achievements: string;
};

export const resumeLabels: Record<"ar" | "en", ResumeLabels> = {
  ar: {
    sections: {
      summary: "الملخص المهني",
      experience: "الخبرات العملية",
      education: "التعليم",
      skills: "المهارات",
      certifications: "الدورات والشهادات",
      languages: "اللغات",
      projects: "المشاريع",
    },
    skillCategories: { technical: "المهارات التقنية", professional: "المهارات المهنية", soft: "المهارات الشخصية" },
    levels: { native: "اللغة الأم", fluent: "طلاقة", advanced: "متقدم", intermediate: "متوسط", basic: "مبتدئ" },
    present: "حتى الآن",
    yearsOfExperience: (n) => `${n} سنوات خبرة`,
    achievements: "الإنجازات",
  },
  en: {
    sections: {
      summary: "Professional Summary",
      experience: "Work Experience",
      education: "Education",
      skills: "Skills",
      certifications: "Courses & Certifications",
      languages: "Languages",
      projects: "Projects",
    },
    skillCategories: { technical: "Technical Skills", professional: "Professional Skills", soft: "Soft Skills" },
    levels: { native: "Native", fluent: "Fluent", advanced: "Advanced", intermediate: "Intermediate", basic: "Basic" },
    present: "Present",
    yearsOfExperience: (n) => `${n} years of experience`,
    achievements: "Achievements",
  },
};

/** "2021-03-01" -> "03/2021"; "" -> "" */
export function formatMonth(value: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(value);
  return m ? `${m[2]}/${m[1]}` : "";
}

export function formatRange(start: string, end: string, current: boolean, presentLabel: string): string {
  const a = formatMonth(start);
  const b = current ? presentLabel : formatMonth(end);
  if (a && b) return `${a} – ${b}`;
  return a || b;
}

/** Splits free text into bullet lines (one per line, leading "-", "•" or "*" removed). */
export function toBullets(textValue: string): string[] {
  return textValue
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-•*·]\s*/, "").trim())
    .filter(Boolean);
}
