export const ENGINE_VERSION = "rules-1.1";

export type CriterionId =
  | "keywords" | "skills" | "experience" | "education" | "summary" | "contact" | "format"
  // general check (no job ad)
  | "structure" | "achievements" | "dates" | "skills_list";

export type Criterion = {
  id: CriterionId;
  score: number;
  max: number;
  /** Facts behind the score (rendered as explanations in the UI language). */
  facts: Record<string, string | number | boolean | string[] | null>;
};

export type Keyword = { term: string; category: string; found: boolean; weight: number };

/** Message codes (localised in the UI) with parameters. */
export type Note = { code: string; params?: Record<string, string | number | string[]> };

export type AnalysisResult = {
  score: number;
  criteria: Criterion[];
  keywords: Keyword[];
  strengths: Note[];
  weaknesses: Note[];
  recommendations: Note[];
  engineVersion: string;
};

/** What we know about the resume besides its raw text. */
export type ResumeInput = {
  text: string;
  source: "upload" | "builder";
  fileType?: "pdf" | "docx";
  locale?: "ar" | "en";
  /** From the builder only (exact data); uploads are inferred from text. */
  structured?: {
    targetTitle: string;
    jobTitles: string[];
    summary: string;
    yearsOfExperience: number | null;
    degrees: string[];
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    sectionCount: { experience: number; education: number; skills: number };
  };
};

export type JobInput = { text: string; title?: string };
