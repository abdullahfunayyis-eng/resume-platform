import "server-only";
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  TextRun,
  type IRunOptions,
} from "docx";
import type { RenderConfig } from "@/components/resume/resume-document";
import { formatMonth, formatRange, resumeLabels, toBullets } from "@/lib/resume/labels";
import { isBlankEntry, SKILL_CATEGORIES, type ResumeDoc, type SectionKey } from "@/lib/resume/schema";

/**
 * Builds an ATS-friendly Word document: one column, real headings and lists,
 * no tables, text boxes or images. Arabic resumes are right-to-left.
 */
export async function resumeDocx(doc: ResumeDoc, config: RenderConfig): Promise<Buffer> {
  const rtl = doc.locale === "ar";
  const L = resumeLabels[doc.locale];
  const accent = config.accent.replace("#", "");
  const font = { ascii: "Arial", hAnsi: "Arial", cs: "Arial", eastAsia: "Arial" };
  const sep = rtl ? "، " : ", ";
  const gap = config.density === "compact" ? 80 : config.density === "relaxed" ? 160 : 120;

  const run = (text: string, o: Partial<IRunOptions> = {}) =>
    new TextRun({
      text,
      font,
      size: 22,
      sizeComplexScript: 22,
      rightToLeft: rtl,
      language: rtl ? { value: "ar-SA", bidirectional: "ar-SA" } : { value: "en-US" },
      ...o,
      ...(o.bold ? { boldComplexScript: true } : {}),
    });

  const para = (children: TextRun[], o: { after?: number; before?: number; bullet?: boolean; heading?: boolean } = {}) =>
    new Paragraph({
      children,
      bidirectional: rtl,
      alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT,
      spacing: { after: o.after ?? 40, before: o.before ?? 0, line: config.density === "compact" ? 252 : 276 },
      ...(o.bullet ? { numbering: { reference: "bullets", level: 0 } } : {}),
      ...(o.heading ? { heading: HeadingLevel.HEADING_2, keepNext: true } : {}),
    });

  const heading = (text: string) =>
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      keepNext: true,
      bidirectional: rtl,
      alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT,
      spacing: { before: gap * 2, after: 80 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: accent, space: 2 } },
      children: [run(config.headingStyle === "caps" && !rtl ? text.toUpperCase() : text, { bold: true, size: 24, sizeComplexScript: 24, color: accent })],
    });

  const bullets = (text: string) => {
    const items = toBullets(text);
    if (items.length === 1) return [para([run(items[0])])];
    return items.map((b) => para([run(b)], { bullet: true, after: 20 }));
  };

  const entryHead = (title: string, meta: string) => [
    ...(title ? [para([run(title, { bold: true })], { before: gap, after: 0 })] : []),
    ...(meta ? [para([run(meta, { color: "555555" })], { after: 20 })] : []),
  ];

  const p = doc.personal;
  const contact = [p.email, p.phone, [p.city.trim(), p.country.trim()].filter(Boolean).join(sep), p.linkedin_url, p.portfolio_url]
    .map((v) => v.trim())
    .filter(Boolean)
    .join(" | ");

  const sections: Record<SectionKey, Paragraph[]> = {
    summary: doc.professional_summary.trim()
      ? [heading(L.sections.summary), ...doc.professional_summary.trim().split(/\r?\n/).filter(Boolean).map((l) => para([run(l)]))]
      : [],
    experience: (() => {
      const items = doc.experience.filter((e) => !isBlankEntry(e));
      if (!items.length) return [];
      return [
        heading(L.sections.experience),
        ...items.flatMap((e) => [
          ...entryHead(
            [e.job_title, e.company].filter((x) => x.trim()).join(" — "),
            [e.location, formatRange(e.start_date, e.end_date, e.is_current, L.present)].filter(Boolean).join(" | "),
          ),
          ...bullets(e.responsibilities),
          ...(e.achievements.trim() ? [para([run(L.achievements, { bold: true })], { before: 40 }), ...bullets(e.achievements)] : []),
        ]),
      ];
    })(),
    education: (() => {
      const items = doc.education.filter((e) => !isBlankEntry(e));
      if (!items.length) return [];
      return [
        heading(L.sections.education),
        ...items.flatMap((e) => [
          ...entryHead(
            [e.degree, e.major].filter((x) => x.trim()).join(rtl ? " في " : " in ") || e.institution,
            [e.degree || e.major ? e.institution : "", e.graduation_year].filter(Boolean).join(" | "),
          ),
          ...(e.details.trim() ? [para([run(e.details.trim())])] : []),
        ]),
      ];
    })(),
    skills: (() => {
      const skills = doc.skills.filter((s) => s.name.trim());
      if (!skills.length) return [];
      return [
        heading(L.sections.skills),
        ...SKILL_CATEGORIES.flatMap((cat) => {
          const names = skills.filter((s) => s.category === cat).map((s) => s.name.trim());
          return names.length ? [para([run(`${L.skillCategories[cat]}: `, { bold: true }), run(names.join(sep))])] : [];
        }),
      ];
    })(),
    certifications: (() => {
      const items = doc.certifications.filter((e) => !isBlankEntry(e));
      if (!items.length) return [];
      return [
        heading(L.sections.certifications),
        ...items.map((c) => {
          const meta = [c.issuer, formatMonth(c.issued_on)].filter(Boolean).join(" | ");
          return para([run(c.name, { bold: true }), ...(meta ? [run(` — ${meta}`)] : [])], { bullet: true, after: 20 });
        }),
      ];
    })(),
    languages: (() => {
      const items = doc.languages.filter((l) => l.language.trim());
      if (!items.length) return [];
      return [heading(L.sections.languages), para([run(items.map((l) => `${l.language.trim()} (${L.levels[l.proficiency]})`).join(sep))])];
    })(),
    projects: (() => {
      const items = doc.projects.filter((e) => !isBlankEntry(e));
      if (!items.length) return [];
      return [
        heading(L.sections.projects),
        ...items.flatMap((pr) => [...entryHead([pr.name, pr.role].filter((x) => x.trim()).join(" — "), pr.url), ...bullets(pr.description)]),
      ];
    })(),
  };

  const header: Paragraph[] = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      bidirectional: rtl,
      alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT,
      spacing: { after: 40 },
      children: [run(p.full_name.trim() || doc.title, { bold: true, size: 40, sizeComplexScript: 40, color: accent })],
    }),
    ...(doc.target_job_title.trim() ? [para([run(doc.target_job_title.trim(), { bold: true, size: 25, sizeComplexScript: 25 })])] : []),
    ...(contact ? [para([run(contact, { color: "444444" })], { after: 80 })] : []),
  ];

  const document = new Document({
    creator: "Smart Resume",
    title: p.full_name.trim() || doc.title,
    styles: {
      default: { document: { run: { font, size: 22 } } },
      paragraphStyles: [
        { id: "Title", name: "Title", basedOn: "Normal", next: "Normal", run: { font, color: accent } },
        { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", run: { font, color: accent, bold: true } },
      ],
    },
    numbering: {
      config: [
        {
          reference: "bullets",
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "•",
              alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT,
              style: { paragraph: { indent: rtl ? { right: 360, hanging: 240 } : { left: 360, hanging: 240 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4
            margin: { top: 794, bottom: 794, left: 850, right: 850 },
          },
        },
        children: [...header, ...doc.section_order.flatMap((k) => sections[k])],
      },
    ],
  });

  return Packer.toBuffer(document);
}

/** A cover letter as a plain, editable Word document (RTL for Arabic). */
export async function letterDocx(content: string, locale: "ar" | "en"): Promise<Buffer> {
  const rtl = locale === "ar";
  const font = { ascii: "Arial", hAnsi: "Arial", cs: "Arial", eastAsia: "Arial" };
  const paragraphs = content.split(/\r?\n/).map(
    (line) =>
      new Paragraph({
        bidirectional: rtl,
        alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT,
        spacing: { after: line.trim() ? 60 : 120, line: 300 },
        children: [
          new TextRun({
            text: line,
            font,
            size: 24,
            sizeComplexScript: 24,
            rightToLeft: rtl,
            language: rtl ? { value: "ar-SA", bidirectional: "ar-SA" } : { value: "en-US" },
          }),
        ],
      }),
  );
  const doc = new Document({
    sections: [{ properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children: paragraphs }],
  });
  return Packer.toBuffer(doc);
}
