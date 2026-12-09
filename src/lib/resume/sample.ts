import { resumeDocSchema, type ResumeDoc } from "./schema";

/**
 * Example content used ONLY to preview templates in the template library.
 * Clearly labelled as an example in the UI; never saved to anyone's account.
 */
export const sampleResume: Record<"ar" | "en", ResumeDoc> = {
  ar: resumeDocSchema.parse({
    title: "مثال",
    locale: "ar",
    target_job_title: "محاسب أول",
    professional_summary:
      "محاسب بخبرة في إعداد القوائم المالية والإقفال الشهري وإقرارات ضريبة القيمة المضافة، وأعمل على أنظمة ERP.",
    personal: { full_name: "سارة أحمد", email: "sara@example.com", phone: "+966 5X XXX XXXX", city: "الرياض", country: "السعودية" },
    experience: [
      {
        company: "شركة مثال للتجارة",
        job_title: "محاسب",
        start_date: "2021-01-01",
        is_current: true,
        responsibilities: "إعداد القيود اليومية والتسويات البنكية\nإعداد إقرارات ضريبة القيمة المضافة",
      },
    ],
    education: [{ institution: "جامعة الملك سعود", major: "المحاسبة", degree: "بكالوريوس", graduation_year: "2020" }],
    skills: [
      { name: "Excel", category: "technical" },
      { name: "SAP", category: "technical" },
      { name: "ضريبة القيمة المضافة", category: "professional" },
      { name: "العمل ضمن فريق", category: "soft" },
    ],
    certifications: [{ name: "شهادة SOCPA", issuer: "الهيئة السعودية للمراجعين والمحاسبين" }],
    languages: [
      { language: "العربية", proficiency: "native" },
      { language: "الإنجليزية", proficiency: "advanced" },
    ],
  }),
  en: resumeDocSchema.parse({
    title: "Example",
    locale: "en",
    target_job_title: "Senior Accountant",
    professional_summary:
      "Accountant experienced in financial statements, month-end close and VAT returns, working with ERP systems.",
    personal: { full_name: "Sara Ahmed", email: "sara@example.com", phone: "+966 5X XXX XXXX", city: "Riyadh", country: "Saudi Arabia" },
    experience: [
      {
        company: "Example Trading Co.",
        job_title: "Accountant",
        start_date: "2021-01-01",
        is_current: true,
        responsibilities: "Prepared daily journal entries and bank reconciliations\nPrepared VAT returns",
      },
    ],
    education: [{ institution: "King Saud University", major: "Accounting", degree: "Bachelor's", graduation_year: "2020" }],
    skills: [
      { name: "Excel", category: "technical" },
      { name: "SAP", category: "technical" },
      { name: "VAT", category: "professional" },
      { name: "Teamwork", category: "soft" },
    ],
    certifications: [{ name: "SOCPA Certificate", issuer: "Saudi Organization for Chartered and Professional Accountants" }],
    languages: [
      { language: "Arabic", proficiency: "native" },
      { language: "English", proficiency: "advanced" },
    ],
  }),
};
