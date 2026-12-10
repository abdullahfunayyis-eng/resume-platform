import type { CSSProperties, ReactNode } from "react";
import { formatMonth, formatRange, resumeLabels, toBullets } from "@/lib/resume/labels";
import { isBlankEntry, SKILL_CATEGORIES, type ResumeDoc, type SectionKey } from "@/lib/resume/schema";

export type RenderConfig = {
  accent: string;
  headingStyle: "underline" | "caps" | "bar";
  density: "compact" | "normal" | "relaxed";
};

const DENSITY = {
  compact: { gap: "0.7rem", line: 1.4, base: "10.5pt" },
  normal: { gap: "1rem", line: 1.5, base: "11pt" },
  relaxed: { gap: "1.3rem", line: 1.6, base: "11pt" },
} as const;

/**
 * ATS-friendly resume: single column, real text, semantic headings,
 * no tables, images or graphics. Language & direction follow the resume.
 */
export function ResumeDocument({ doc, config }: { doc: ResumeDoc; config: RenderConfig }) {
  const L = resumeLabels[doc.locale];
  const d = DENSITY[config.density];
  const p = doc.personal;
  const exp = doc.experience.filter((e) => !isBlankEntry(e));
  const edu = doc.education.filter((e) => !isBlankEntry(e));
  const skills = doc.skills.filter((s) => s.name.trim());
  const certs = doc.certifications.filter((e) => !isBlankEntry(e));
  const langs = doc.languages.filter((e) => e.language.trim());
  const projects = doc.projects.filter((e) => !isBlankEntry(e));

  const contact = [p.email, p.phone, [p.city.trim(), p.country.trim()].filter(Boolean).join(doc.locale === "ar" ? "، " : ", "), p.linkedin_url, p.portfolio_url]
    .map((v) => v.trim())
    .filter(Boolean);

  const sections: Record<SectionKey, ReactNode> = {
    summary: doc.professional_summary.trim() ? (
      <Section key="summary" title={L.sections.summary} config={config}>
        <p style={{ whiteSpace: "pre-line" }}>{doc.professional_summary.trim()}</p>
      </Section>
    ) : null,
    experience: exp.length ? (
      <Section key="experience" title={L.sections.experience} config={config}>
        {exp.map((e, i) => (
          <div key={i} style={{ marginTop: i ? d.gap : 0 }}>
            <EntryHead
              title={[e.job_title, e.company].filter((x) => x.trim()).join(" — ")}
              meta={[e.location, formatRange(e.start_date, e.end_date, e.is_current, L.present)].filter(Boolean).join(" | ")}
            />
            <Bullets text={e.responsibilities} />
            {e.achievements.trim() && (
              <>
                <p style={{ marginTop: "0.25rem", fontWeight: 600 }}>{L.achievements}</p>
                <Bullets text={e.achievements} />
              </>
            )}
          </div>
        ))}
      </Section>
    ) : null,
    education: edu.length ? (
      <Section key="education" title={L.sections.education} config={config}>
        {edu.map((e, i) => (
          <div key={i} style={{ marginTop: i ? d.gap : 0 }}>
            <EntryHead
              title={[e.degree, e.major].filter((x) => x.trim()).join(doc.locale === "ar" ? " في " : " in ") || e.institution}
              meta={[e.degree || e.major ? e.institution : "", e.graduation_year].filter(Boolean).join(" | ")}
            />
            {e.details.trim() && <p style={{ whiteSpace: "pre-line" }}>{e.details.trim()}</p>}
          </div>
        ))}
      </Section>
    ) : null,
    skills: skills.length ? (
      <Section key="skills" title={L.sections.skills} config={config}>
        {SKILL_CATEGORIES.map((cat) => {
          const items = skills.filter((s) => s.category === cat).map((s) => s.name.trim());
          if (!items.length) return null;
          return (
            <p key={cat}>
              <strong>{L.skillCategories[cat]}: </strong>
              {items.join(doc.locale === "ar" ? "، " : ", ")}
            </p>
          );
        })}
      </Section>
    ) : null,
    certifications: certs.length ? (
      <Section key="certifications" title={L.sections.certifications} config={config}>
        <ul style={{ margin: 0, paddingInlineStart: "1.1rem" }}>
          {certs.map((c, i) => (
            <li key={i}>
              <strong>{c.name}</strong>
              {[c.issuer, formatMonth(c.issued_on)].filter(Boolean).length > 0 && (
                <span> — {[c.issuer, formatMonth(c.issued_on)].filter(Boolean).join(" | ")}</span>
              )}
            </li>
          ))}
        </ul>
      </Section>
    ) : null,
    languages: langs.length ? (
      <Section key="languages" title={L.sections.languages} config={config}>
        <p>{langs.map((l) => `${l.language.trim()} (${L.levels[l.proficiency]})`).join(doc.locale === "ar" ? "، " : ", ")}</p>
      </Section>
    ) : null,
    projects: projects.length ? (
      <Section key="projects" title={L.sections.projects} config={config}>
        {projects.map((pr, i) => (
          <div key={i} style={{ marginTop: i ? d.gap : 0 }}>
            <EntryHead title={[pr.name, pr.role].filter((x) => x.trim()).join(" — ")} meta={pr.url} metaLtr />
            <Bullets text={pr.description} />
          </div>
        ))}
      </Section>
    ) : null,
  };

  const style: CSSProperties = {
    // Same font in preview, PDF and both languages (Arabic + Latin glyphs).
    // Chosen because PDF text made with it stays readable by ATS parsers.
    fontFamily: '"Readex Pro", Arial, sans-serif',
    fontSize: d.base,
    lineHeight: d.line,
    color: "#1a1a1a",
    background: "#fff",
    display: "flex",
    flexDirection: "column",
    gap: d.gap,
  };

  return (
    <article lang={doc.locale} dir={doc.locale === "ar" ? "rtl" : "ltr"} style={style} className="resume-doc">
      <header>
        <h1 style={{ fontSize: "1.9em", lineHeight: 1.15, margin: 0, color: config.accent, fontWeight: 700 }}>
          {p.full_name.trim() || " "}
        </h1>
        {doc.target_job_title.trim() && (
          <p style={{ fontSize: "1.15em", margin: "0.2rem 0 0", fontWeight: 600 }}>{doc.target_job_title.trim()}</p>
        )}
        {contact.length > 0 && (
          <p style={{ margin: "0.35rem 0 0", color: "#444" }}>
            {contact.map((c, i) => (
              <span key={i}>
                {i > 0 && " | "}
                <bdi>{c}</bdi>
              </span>
            ))}
          </p>
        )}
      </header>
      {doc.section_order.map((k) => sections[k])}
    </article>
  );
}

function Section({ title, config, children }: { title: string; config: RenderConfig; children: ReactNode }) {
  const base: CSSProperties = { margin: "0 0 0.4rem", fontSize: "1.1em", fontWeight: 700, color: config.accent };
  const variant: CSSProperties =
    config.headingStyle === "underline"
      ? { borderBottom: `1.5px solid ${config.accent}`, paddingBottom: "0.15rem" }
      : config.headingStyle === "caps"
        ? { textTransform: "uppercase", letterSpacing: "0.04em", borderBottom: "1px solid #bbb", paddingBottom: "0.15rem" }
        : { borderInlineStart: `4px solid ${config.accent}`, paddingInlineStart: "0.5rem" };
  return (
    <section>
      <h2 style={{ ...base, ...variant }}>{title}</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>{children}</div>
    </section>
  );
}

function EntryHead({ title, meta, metaLtr }: { title: string; meta?: string; metaLtr?: boolean }) {
  return (
    <div>
      {title && <h3 style={{ margin: 0, fontSize: "1em", fontWeight: 700 }}>{title}</h3>}
      {meta && (
        <p style={{ margin: 0, color: "#555" }} dir={metaLtr ? "ltr" : undefined}>
          {meta}
        </p>
      )}
    </div>
  );
}

function Bullets({ text }: { text: string }) {
  const items = toBullets(text);
  if (!items.length) return null;
  if (items.length === 1) return <p style={{ margin: 0 }}>{items[0]}</p>;
  return (
    <ul style={{ margin: "0.15rem 0 0", paddingInlineStart: "1.1rem" }}>
      {items.map((b, i) => (
        <li key={i}>{b}</li>
      ))}
    </ul>
  );
}
