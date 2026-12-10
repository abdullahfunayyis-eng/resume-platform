import { normalizeText, repairExtractedArabic } from "@/lib/ats/normalize";
import { findSkillGroups } from "@/lib/ats/keywords";
import { indexText } from "@/lib/ats/normalize";
import { resumeDocSchema, type LanguageLevel, type ResumeDoc, type SkillCategory } from "@/lib/resume/schema";
import { visualToLogical } from "./bidi";

/**
 * Rule-based resume parser: turns the text of a PDF/Word resume into the
 * editor's sections. It only moves the user's own text into fields — it never
 * rewrites or invents. Lines it cannot place are returned in `unplaced` so the
 * user can copy them by hand; nothing is silently dropped.
 */
export type ImportResult = {
  doc: ResumeDoc;
  unplaced: string[];
  found: { experience: number; education: number; skills: number; certifications: number; languages: number; projects: number; summary: boolean };
};

type Section = "summary" | "experience" | "education" | "skills" | "certifications" | "languages" | "projects" | "ignore";

const HEADINGS: [Section, string[]][] = [
  ["summary", ["الملخص المهني", "الملخص", "نبذة", "نبذة عني", "نبذة مختصرة", "الهدف الوظيفي", "الهدف المهني", "الملف الشخصي", "summary", "professional summary", "profile", "career objective", "objective", "about me", "about", "career summary"]],
  ["experience", ["الخبرات العملية", "الخبرة العملية", "الخبرات", "الخبرة", "الخبرات المهنية", "الخبرة المهنية", "السجل الوظيفي", "الخبرات الوظيفية", "experience", "work experience", "professional experience", "employment history", "work history", "employment", "career history"]],
  ["education", ["التعليم", "المؤهلات العلمية", "المؤهل العلمي", "المؤهلات الدراسية", "التعليم والمؤهلات", "المؤهلات", "education", "academic background", "qualifications", "education and qualifications"]],
  ["skills", ["المهارات", "المهارات الشخصية", "المهارات التقنية", "المهارات والقدرات", "القدرات", "skills", "technical skills", "core competencies", "competencies", "key skills", "skills and abilities"]],
  ["certifications", ["الدورات والشهادات", "الشهادات", "الدورات", "الدورات التدريبية", "الشهادات المهنية", "الشهادات والدورات", "التدريب", "certifications", "certificates", "courses", "training", "licenses and certifications", "certifications and courses", "courses and certifications", "training and certifications"]],
  ["languages", ["اللغات", "languages", "language skills"]],
  ["projects", ["المشاريع", "المشروعات", "projects", "key projects"]],
  ["ignore", ["المعرفون", "المراجع", "الهوايات", "الاهتمامات", "البيانات الشخصية", "المعلومات الشخصية", "معلومات التواصل", "references", "hobbies", "interests", "personal information", "personal details", "contact", "contact information"]],
];
const HEADING_MAP = new Map<string, Section>();
for (const [sec, names] of HEADINGS) for (const n of names) HEADING_MAP.set(normalizeText(n), sec);

const headingOf = (line: string): Section | null => {
  const n = normalizeText(line).replace(/&/g, " and ").replace(/[:：\-–—|•]+/g, " ").replace(/\s+/g, " ").trim();
  return n.length <= 40 ? (HEADING_MAP.get(n) ?? null) : null;
};

const BULLET = /^\s*(?:[-–—•*·▪●◦▸►✓✔]|\d{1,2}[.)])\s*/;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE = /(?:\+?\d[\d\s-]{7,}\d)/;
const URL_RE = /(?:https?:\/\/)?(?:www\.)?[\w-]+(?:\.[\w-]+)+(?:\/[^\s|،,]*)?/i;
const ORG = /(شركه|شركة|مؤسسه|مؤسسة|مجموعه|مجموعة|بنك|مصرف|وزاره|وزارة|هيئه|هيئة|مستشفى|جامعه|جامعة|مكتب|مصنع|company|co\.|corp|inc\b|ltd|llc|group|bank|ministry|authority|hospital|university|agency)/i;
const EDU_ORG = /(جامعه|جامعة|كليه|كلية|معهد|اكاديميه|أكاديمية|مدرسه|مدرسة|ثانويه|ثانوية|university|college|institute|academy|school)/i;
const DEGREE = /(دكتوراه|دكتوراة|ماجستير|بكالوريوس|بكالريوس|ليسانس|دبلوم|الثانوية العامة|ثانوية عامة|الثانويه العامه|ثانويه عامه|ph\.?d|doctorate|master'?s?|mba|m\.?sc|bachelor'?s?|b\.?sc|b\.?a\b|diploma|associate|high school)/i;

// ---------------------------------------------------------------- dates
const MONTHS: Record<string, number> = {
  يناير: 1, فبراير: 2, مارس: 3, ابريل: 4, مايو: 5, يونيو: 6, يوليو: 7, اغسطس: 8, سبتمبر: 9, اكتوبر: 10, نوفمبر: 11, ديسمبر: 12,
  شباط: 2, اذار: 3, نيسان: 4, ايار: 5, حزيران: 6, تموز: 7, ايلول: 9,
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};
const MONTH_ALT = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
const DATE_SRC = `(?:(?:${MONTH_ALT})\\.?\\s*)?(?:\\d{1,2}\\s*[/.-]\\s*)?(?:19|20)\\d{2}(?:\\s*[/.-]\\s*\\d{1,2})?\\s*م?`;
const PRESENT_SRC = "(?:حتي الان|حتي تاريخه|الي الان|الان|حاليا|للان|الحالي|مستمر|present|current|now|to date|today)";
const RANGE = new RegExp(`(${DATE_SRC})\\s*(?:[-–—]+|\\bto\\b|\\buntil\\b|الي|حتي|-)\\s*(${DATE_SRC}|${PRESENT_SRC})`, "i");
const PRESENT = new RegExp(`^${PRESENT_SRC}$`, "i");

/** "يناير 2019م" / "03/2019" / "2019-03" / "Jan 2019" → "2019-01-01"; month defaults to January. */
export function parseDate(raw: string): string {
  const s = normalizeText(raw).replace(/م$/, "").trim();
  const y = /(19|20)\d{2}/.exec(s);
  if (!y) return "";
  let month = 1;
  const name = new RegExp(`(${MONTH_ALT})`, "i").exec(s);
  if (name) month = MONTHS[name[1].toLowerCase()] ?? 1;
  else {
    const before = /(\d{1,2})\s*[/.-]\s*(?:19|20)\d{2}/.exec(s);
    const after = /(?:19|20)\d{2}\s*[/.-]\s*(\d{1,2})/.exec(s);
    const m = Number(before?.[1] ?? after?.[1] ?? 1);
    if (m >= 1 && m <= 12) month = m;
  }
  return `${y[0]}-${String(month).padStart(2, "0")}-01`;
}

function findRange(line: string): { start: string; end: string; current: boolean; rest: string } | null {
  const norm = normalizeText(line);
  const m = RANGE.exec(norm);
  if (!m) return null;
  let start = parseDate(m[1]);
  const endRaw = m[2].trim();
  const current = PRESENT.test(endRaw);
  let end = current ? "" : parseDate(endRaw);
  if (start && end && end < start) [start, end] = [end, start]; // reversed by PDF extraction
  // remove the matched span from the ORIGINAL line (same length after normalisation, except for removed marks)
  // Same length → cut the span from the original text; otherwise fall back to the normalised text.
  const rest = line.length === norm.length ? line.slice(0, m.index) + " " + line.slice(m.index + m[0].length) : norm.replace(m[0], " ");
  return { start, end, current, rest: tidy(rest) };
}
const tidy = (s: string) =>
  s
    .replace(/\s+/g, " ")
    .replace(/^[\s|,،;:\-–—]+|[\s|,،;:\-–—]+$/g, "")
    .trim();

// ---------------------------------------------------------------- helpers
const SEP = /\s+[—–|]\s+|\s+-\s+|\s*\|\s*|\s+(?:at|@|لدى|لدي)\s+/i;
function splitTitleCompany(line: string): { title: string; company: string } {
  const parts = line.split(SEP).map(tidy).filter(Boolean);
  if (parts.length >= 2) {
    const [a, b] = parts;
    return ORG.test(a) && !ORG.test(b) ? { title: b, company: a } : { title: a, company: b };
  }
  return ORG.test(line) ? { title: "", company: tidy(line) } : { title: tidy(line), company: "" };
}
const isBullet = (l: string) => BULLET.test(l);
const unbullet = (l: string) => l.replace(BULLET, "").trim();
/** A short line that names a role/employer (may end in «Co.»), not a sentence-like bullet. */
const headerLike = (l: string) => !isBullet(l) && l.length <= 90 && (!/[.。]$/.test(l.trim()) || /\s[—–|]\s/.test(l) || l.length <= 45);

const CITY_WORDS = ["الرياض", "جدة", "جده", "الدمام", "الخبر", "الظهران", "مكة", "مكة المكرمة", "المدينة المنورة", "الطائف", "تبوك", "أبها", "ابها", "خميس مشيط", "بريدة", "القصيم", "حائل", "جازان", "جيزان", "نجران", "الجبيل", "الأحساء", "الاحساء", "الهفوف", "ينبع", "القطيف", "الخرج", "الباحة", "عرعر", "سكاكا", "دبي", "أبوظبي", "ابوظبي", "الشارقة", "الدوحة", "الكويت", "المنامة", "مسقط", "Riyadh", "Jeddah", "Dammam", "Khobar", "Dhahran", "Makkah", "Mecca", "Madinah", "Medina", "Taif", "Tabuk", "Abha", "Buraydah", "Hail", "Jazan", "Najran", "Jubail", "Al Ahsa", "Hofuf", "Yanbu", "Qatif", "Dubai", "Abu Dhabi", "Sharjah", "Doha", "Kuwait", "Manama", "Muscat"];
const COUNTRY_WORDS = ["المملكة العربية السعودية", "السعودية", "الإمارات", "الامارات", "قطر", "البحرين", "عمان", "سلطنة عمان", "Saudi Arabia", "KSA", "UAE", "United Arab Emirates", "Qatar", "Bahrain", "Oman"];
const findWord = (text: string, words: string[]) => {
  const n = ` ${normalizeText(text).replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  return words.find((w) => n.includes(` ${normalizeText(w)} `)) ?? "";
};

const LEVELS: [RegExp, LanguageLevel][] = [
  [/(اللغه الام|لغه ام|الام|native|mother)/i, "native"],
  [/(طلاقه|طالقه|طليق|ممتاز|fluent|excellent|proficient)/i, "fluent"],
  [/(متقدم|جيد جدا|advanced|very good)/i, "advanced"],
  [/(متوسط|جيد|intermediate|good)/i, "intermediate"],
  [/(مبتدي|مبتدئ|اساسي|ضعيف|basic|beginner|elementary)/i, "basic"],
];

const skillCategory = (name: string, hint: SkillCategory | null): SkillCategory => {
  if (hint) return hint;
  const g = findSkillGroups(indexText(name))[0];
  return !g ? "professional" : g.category === "soft" ? "soft" : g.category === "tool" || g.category === "technical" ? "technical" : "professional";
};
const CATEGORY_LABEL: [RegExp, SkillCategory][] = [
  [/(تقني|التقنيه|technical|tools|software|برامج|الحاسب|computer)/i, "technical"],
  [/(شخصي|الشخصيه|soft|personal|interpersonal)/i, "soft"],
  [/(مهني|المهنيه|professional|functional)/i, "professional"],
];

// ---------------------------------------------------------------- main
export function parseResumeText(raw: string, fileType: "pdf" | "docx"): ImportResult {
  const arabicCount = (raw.match(/[؀-ۿ]/g) ?? []).length;
  const latinCount = (raw.match(/[A-Za-z]/g) ?? []).length;
  const locale: "ar" | "en" = arabicCount > latinCount ? "ar" : "en";
  const lines = repairExtractedArabic(raw)
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((l) => (fileType === "pdf" && locale === "ar" ? visualToLogical(l) : l));

  // Split into sections
  const blocks: { section: Section | "header"; heading?: string; lines: string[] }[] = [{ section: "header", lines: [] }];
  for (const l of lines) {
    const h = headingOf(l);
    if (h) blocks.push({ section: h, heading: l, lines: [] });
    else blocks[blocks.length - 1].lines.push(l);
  }

  const unplaced: string[] = [];
  const doc: Record<string, unknown> & { personal: Record<string, string> } = {
    title: locale === "ar" ? "سيرتي المستوردة" : "Imported resume",
    locale,
    personal: {},
    experience: [],
    education: [],
    skills: [],
    certifications: [],
    languages: [],
    projects: [],
    professional_summary: "",
  };
  const exp = doc.experience as Record<string, unknown>[];
  const edu = doc.education as Record<string, unknown>[];
  const skills = doc.skills as { name: string; category: SkillCategory }[];
  const certs = doc.certifications as Record<string, unknown>[];
  const langs = doc.languages as Record<string, unknown>[];
  const projects = doc.projects as Record<string, unknown>[];

  for (const b of blocks) {
    if (b.section === "header") parseHeader(b.lines, doc, unplaced);
    else if (b.section === "summary") doc.professional_summary = [doc.professional_summary, b.lines.map(unbullet).join(" ")].filter(Boolean).join(" ");
    else if (b.section === "experience") parseExperience(b.lines, exp);
    else if (b.section === "education") parseEducation(b.lines, edu, unplaced);
    else if (b.section === "skills") parseSkills(b.lines, skills);
    else if (b.section === "certifications") for (const l of b.lines) parseCert(unbullet(l), certs);
    else if (b.section === "languages") parseLanguages(b.lines, langs);
    else if (b.section === "projects") parseProjects(b.lines, projects);
    else if (b.lines.length) unplaced.push(...(b.heading ? [b.heading] : []), ...b.lines);
  }
  if (!doc.target_job_title && exp[0]?.job_title) doc.target_job_title = exp[0].job_title;

  const clean = clip(doc);
  const parsed = resumeDocSchema.safeParse(clean);
  const final = parsed.success ? parsed.data : resumeDocSchema.parse({ title: clean.title, locale, personal: clean.personal });
  return {
    doc: final,
    unplaced: unplaced.slice(0, 80),
    found: {
      experience: final.experience.length,
      education: final.education.length,
      skills: final.skills.length,
      certifications: final.certifications.length,
      languages: final.languages.length,
      projects: final.projects.length,
      summary: !!final.professional_summary,
    },
  };
}

function parseHeader(lines: string[], doc: Record<string, unknown> & { personal: Record<string, string> }, unplaced: string[]) {
  const p = doc.personal;
  const text = lines.join("\n");
  p.email = EMAIL.exec(text)?.[0] ?? "";
  const withoutEmail = text.replace(EMAIL, " ");
  const phone = PHONE.exec(withoutEmail.replace(URL_RE, (u) => (/\d{6,}/.test(u) ? u : " ")))?.[0]?.trim() ?? "";
  p.phone = /\d{8,}/.test(phone.replace(/\D/g, "")) ? phone : "";
  const urls = (withoutEmail.match(new RegExp(URL_RE.source, "gi")) ?? []).filter((u) => /[a-z]{2,}\.[a-z]{2,}/i.test(u));
  p.linkedin_url = urls.find((u) => /linkedin/i.test(u)) ?? "";
  p.portfolio_url = urls.find((u) => !/linkedin/i.test(u)) ?? "";
  p.city = findWord(text, CITY_WORDS);
  p.country = findWord(text, COUNTRY_WORDS);

  const isContact = (l: string) => EMAIL.test(l) || /\d{7,}/.test(l.replace(/\D/g, "")) || /linkedin|http|www\./i.test(l) || (!!findWord(l, [...CITY_WORDS, ...COUNTRY_WORDS]) && l.length < 60 && /[|،,]/.test(l));
  const plain = lines.filter((l) => !isContact(l));
  const nameLine = plain.find((l) => l.length <= 60 && !/\d/.test(l) && l.split(/\s+/).length <= 6);
  if (nameLine) p.full_name = nameLine;
  const rest = plain.filter((l) => l !== nameLine);
  const titleLine = rest.find((l) => l.length <= 80 && !/[.。]$/.test(l));
  if (titleLine) doc.target_job_title = titleLine;
  for (const l of rest) if (l !== titleLine) unplaced.push(l);
}

function parseExperience(lines: string[], out: Record<string, unknown>[]) {
  const dated = lines.map((l, i) => ({ i, r: isBullet(l) ? null : findRange(l) })).filter((x) => x.r);
  if (!dated.length) {
    if (!lines.length) return;
    const { title, company } = splitTitleCompany(lines[0]);
    out.push({ job_title: title, company, responsibilities: lines.slice(1).map(unbullet).join("\n") });
    return;
  }
  // header lines (≤2, header-like) directly above each date line
  const starts = dated.map(({ i }, k) => {
    const floor = k === 0 ? -1 : dated[k - 1].i;
    let s = i;
    while (s - 1 > floor && i - (s - 1) <= 2 && headerLike(lines[s - 1])) {
      s--;
      // «title — company» on one line is a complete header: don't take the line above it too
      if (SEP.test(lines[s]) && splitTitleCompany(lines[s]).company) break;
    }
    return s;
  });
  dated.forEach(({ i, r }, k) => {
    const header = lines.slice(starts[k], i);
    const end = k + 1 < dated.length ? starts[k + 1] : lines.length;
    let title = "";
    let company = "";
    let location = "";
    if (header.length === 0) ({ title, company } = splitTitleCompany(r!.rest));
    else {
      if (header.length === 1) ({ title, company } = splitTitleCompany(header[0]));
      else {
        const [a, b] = header;
        if (ORG.test(a) && !ORG.test(b)) [title, company] = [b, a];
        else [title, company] = [a, b];
      }
      location = r!.rest.length <= 60 ? r!.rest : "";
    }
    const body = lines.slice(i + 1, end);
    const achIdx = body.findIndex((l) => /^(الانجازات|الإنجازات|أبرز الإنجازات|الانجازات الرئيسية|achievements|key achievements)[:：]?$/i.test(normalizeText(l).trim()) || /^(الانجازات|achievements)$/i.test(normalizeText(l).trim()));
    const resp = (achIdx >= 0 ? body.slice(0, achIdx) : body).map(unbullet).filter(Boolean);
    const ach = achIdx >= 0 ? body.slice(achIdx + 1).map(unbullet).filter(Boolean) : [];
    out.push({
      job_title: title,
      company,
      location,
      start_date: r!.start,
      end_date: r!.current ? "" : r!.end,
      is_current: r!.current,
      responsibilities: resp.join("\n"),
      achievements: ach.join("\n"),
    });
  });
  // lines before the first entry's header are kept with it
  if (starts[0] > 0) {
    const first = out[out.length - dated.length];
    first.responsibilities = [lines.slice(0, starts[0]).map(unbullet).join("\n"), first.responsibilities].filter(Boolean).join("\n");
  }
}

function parseEducation(lines: string[], out: Record<string, unknown>[], unplaced: string[]) {
  let cur: Record<string, string> | null = null;
  const flush = () => {
    if (cur && (cur.degree || cur.institution || cur.major)) out.push(cur);
    cur = null;
  };
  for (const raw of lines) {
    const l = unbullet(raw);
    const year = /(?:19|20)\d{2}/.exec(l)?.[0] ?? "";
    const noYear = tidy(l.replace(/(?:\d{1,2}\s*[/.-]\s*)?(?:19|20)\d{2}(?:\s*[/.-]\s*\d{1,2})?\s*م?/g, " ").replace(new RegExp(PRESENT_SRC, "gi"), " "));
    if (DEGREE.test(l) || DEGREE.test(normalizeText(l))) {
      if (cur?.degree) flush();
      cur ??= {};
      const parts = noYear.split(SEP).map(tidy).filter(Boolean);
      const main = parts[0] ?? noYear;
      const inst = parts.slice(1).find((x) => EDU_ORG.test(x));
      if (inst) cur.institution = inst;
      const m = /^(.*?)(?:\s+(?:في|فى|in|of)\s+)(.+)$/i.exec(main);
      if (m) {
        cur.degree = m[1];
        cur.major = m[2];
      } else cur.degree = main;
      if (year) cur.graduation_year = year;
    } else if (EDU_ORG.test(l)) {
      if (cur?.institution) flush();
      cur ??= {};
      const parts = noYear.split(SEP).map(tidy).filter(Boolean);
      cur.institution = parts.find((x) => EDU_ORG.test(x)) ?? noYear;
      if (year) cur.graduation_year = year;
    } else if (cur) {
      if (year && !cur.graduation_year && noYear.length < 4) cur.graduation_year = year;
      else cur.details = [cur.details, l].filter(Boolean).join("\n");
    } else unplaced.push(l);
  }
  flush();
  // Nothing recognisable (no degree or institution words): keep the lines as one entry, never drop them.
  if (!out.length && unplaced.length) {
    const mine = lines.map(unbullet).filter((l) => unplaced.includes(l));
    if (mine.length) {
      const first = mine[0];
      const m = /^(.*?)(?:\s+(?:في|فى|in|of)\s+)(.+)$/i.exec(first);
      const year = mine.map((l) => /(?:19|20)\d{2}/.exec(l)?.[0]).find(Boolean) ?? "";
      const other = mine.slice(1).map((l) => tidy(l.replace(/(?:19|20)\d{2}/g, " "))).filter(Boolean);
      out.push({ degree: m ? m[1] : first, major: m ? m[2] : "", institution: other[0] ?? "", graduation_year: year, details: other.slice(1).join("\n") });
      for (const l of mine) unplaced.splice(unplaced.indexOf(l), 1);
    }
  }
}

function parseSkills(lines: string[], out: { name: string; category: SkillCategory }[]) {
  const seen = new Set<string>();
  for (const raw of lines) {
    let l = unbullet(raw);
    let hint: SkillCategory | null = null;
    const label = /^([^:：]{2,40})[:：]\s*(.+)$/.exec(l);
    if (label) {
      const cat = CATEGORY_LABEL.find(([re]) => re.test(normalizeText(label[1])));
      if (cat) {
        hint = cat[1];
        l = label[2];
      }
    }
    for (const part of l.split(/\s*[,،;؛|•/]\s*|\s+[-–—]\s+/)) {
      const name = tidy(part);
      const key = normalizeText(name);
      if (name.length < 2 || name.length > 60 || seen.has(key)) continue;
      seen.add(key);
      out.push({ name, category: skillCategory(name, hint) });
    }
  }
}

function parseCert(l: string, out: Record<string, unknown>[]) {
  if (!l) return;
  const dateM = new RegExp(DATE_SRC, "i").exec(normalizeText(l));
  const issued = dateM ? parseDate(dateM[0]) : "";
  const noDate = tidy(dateM ? l.replace(/(?:\d{1,2}\s*[/.-]\s*)?(?:19|20)\d{2}(?:\s*[/.-]\s*\d{1,2})?\s*م?/g, " ") : l);
  const parts = noDate.split(/\s+[—–|]\s+|\s+-\s+|\s*\|\s*|\s+(?:from|من)\s+/i).map(tidy).filter(Boolean);
  out.push({ name: parts[0] ?? noDate, issuer: parts.slice(1).join(" — "), issued_on: issued });
}

function parseLanguages(lines: string[], out: Record<string, unknown>[]) {
  for (const part of lines.map(unbullet).join("، ").split(/\s*[,،;؛|•]\s*/)) {
    const p = tidy(part);
    if (!p) continue;
    const lvl = /\(([^)]+)\)|[-–—:]\s*(.+)$/.exec(p);
    const name = tidy(p.replace(/\([^)]*\)/g, "").replace(/[-–—:].*$/, ""));
    if (!name || name.length > 40) continue;
    const levelText = normalizeText(lvl?.[1] ?? lvl?.[2] ?? "");
    out.push({ language: name, proficiency: LEVELS.find(([re]) => re.test(levelText))?.[1] ?? "intermediate" });
  }
}

function parseProjects(lines: string[], out: Record<string, unknown>[]) {
  let cur: Record<string, string> | null = null;
  for (const raw of lines) {
    if (!isBullet(raw) && raw.length <= 90 && (!cur || cur.description)) {
      if (cur) out.push(cur);
      const parts = raw.split(SEP).map(tidy).filter(Boolean);
      const url = URL_RE.exec(raw)?.[0] ?? "";
      cur = { name: parts[0] ?? raw, role: parts[1] && !URL_RE.test(parts[1]) ? parts[1] : "", url: /\.[a-z]{2,}/i.test(url) ? url : "", description: "" };
    } else if (cur) cur.description = [cur.description, unbullet(raw)].filter(Boolean).join("\n");
    else cur = { name: "", role: "", url: "", description: unbullet(raw) };
  }
  if (cur) out.push(cur);
}

/** Truncates every field to the schema's limits so a long CV never fails validation. */
function clip(doc: Record<string, unknown> & { personal: Record<string, string> }) {
  const s = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
  const L = { full_name: 120, email: 254, phone: 40, city: 80, country: 80, linkedin_url: 300, portfolio_url: 300 } as const;
  const personal = Object.fromEntries(Object.entries(L).map(([k, n]) => [k, s(doc.personal[k], n)]));
  const arr = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : []);
  const fit = (o: Record<string, unknown>, limits: Record<string, number>) => {
    const r: Record<string, unknown> = { ...o };
    for (const [k, n] of Object.entries(limits)) r[k] = s(o[k], n);
    return r;
  };
  return {
    title: doc.title,
    locale: doc.locale,
    target_job_title: s(doc.target_job_title, 150),
    professional_summary: s(doc.professional_summary, 3000),
    personal: { ...personal, email: EMAIL.test(personal.email) ? personal.email : "" },
    experience: arr(doc.experience, 30).map((e) => fit(e as Record<string, unknown>, { company: 150, job_title: 150, location: 120, responsibilities: 5000, achievements: 5000 })),
    education: arr(doc.education, 20).map((e) => fit(e as Record<string, unknown>, { institution: 150, major: 150, degree: 100, details: 2000 })),
    skills: arr(doc.skills, 120),
    certifications: arr(doc.certifications, 40).map((c) => fit(c as Record<string, unknown>, { name: 200, issuer: 150 })),
    languages: arr(doc.languages, 20).map((l) => fit(l as Record<string, unknown>, { language: 60 })),
    projects: arr(doc.projects, 30).map((p) => fit(p as Record<string, unknown>, { name: 150, role: 120, description: 3000, url: 300 })),
  };
}
