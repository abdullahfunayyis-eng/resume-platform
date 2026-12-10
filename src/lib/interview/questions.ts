import { extractJobKeywords, keywordFound, type JobKeyword } from "@/lib/ats/keywords";
import { guessJobTitle } from "@/lib/ats/engine";
import { indexText } from "@/lib/ats/normalize";
import { resumeFacts } from "@/lib/assistant/facts";
import { rewriteBullet, splitBullets } from "@/lib/assistant/rewrite";
import { isBlankEntry, type ResumeDoc } from "@/lib/resume/schema";

/**
 * Interview preparation from the job ad and the user's own resume.
 * Questions are templates; anything specific (a skill, a past task) comes
 * from the job ad or from text the user wrote. Answers are never written for
 * the user: we give structure (STAR), evidence from their resume, and tips.
 */
export type QuestionCategory = "intro" | "motivation" | "requirement" | "experience" | "gap" | "practical";
export type Evidence = { text: string; context: string };
export type Question = {
  id: string;
  category: QuestionCategory;
  text: string;
  why: string;
  tips: string[];
  /** lines from the user's resume to build the answer on */
  evidence: Evidence[];
  /** answer with Situation–Task–Action–Result */
  star: boolean;
  /** job-ad keyword this question is about (for feedback) */
  keyword?: string;
};
export type InterviewPlan = {
  locale: "ar" | "en";
  jobTitle: string;
  company: string;
  questions: Question[];
  askThem: string[];
  matched: string[];
  gaps: string[];
  /** job-ad terms used to check whether practice answers stay on topic */
  focusTerms: string[];
};

type Bullet = { text: string; context: string; idx: ReturnType<typeof indexText>; achievement: boolean };

function resumeBullets(doc: ResumeDoc): Bullet[] {
  const out: Bullet[] = [];
  for (const e of doc.experience.filter((x) => !isBlankEntry(x))) {
    const context = [e.job_title, e.company].filter(Boolean).join(doc.locale === "ar" ? " — " : " — ");
    for (const [field, achievement] of [[e.achievements, true], [e.responsibilities, false]] as const)
      for (const b of splitBullets(field)) {
        const text = rewriteBullet(b, doc.locale).suggestion;
        if (text.length >= 8) out.push({ text, context, idx: indexText(b), achievement });
      }
  }
  for (const p of doc.projects) for (const b of splitBullets(p.description)) out.push({ text: b, context: p.name, idx: indexText(b), achievement: false });
  return out;
}

const T = {
  ar: {
    intro: "عرّفنا بنفسك.",
    introWhy: "سؤال الافتتاح في كل مقابلة تقريباً؛ يقيس قدرتك على تلخيص خبرتك في دقيقة إلى دقيقتين.",
    introTips: (f: { title: string; years: number | null; skills: string[] }) =>
      [
        `ابدأ بمسماك${f.years ? ` وسنوات خبرتك (${f.years})` : ""}: «${f.title}».`,
        "اذكر أبرز إنجاز واحد في آخر عمل لك، بأرقام إن كانت لديك.",
        f.skills.length ? `اربط حديثك بمهاراتك الأقرب للوظيفة: ${f.skills.join("، ")}.` : "اربط حديثك بما تطلبه الوظيفة.",
        "اختم بسبب اهتمامك بهذه الوظيفة تحديداً. لا تسرد سيرتك سطراً سطراً.",
      ],
    why: (title: string, company: string) => `لماذا تريد العمل ${company ? `لدى ${company}` : "لدينا"} في وظيفة «${title}»؟`,
    whyWhy: "يريدون معرفة أنك فهمت الوظيفة والجهة، وأن اختيارك مدروس.",
    whyTips: ["اقرأ عن الجهة قبل المقابلة: نشاطها، وأخبارها، ورؤيتها.", "اربط ما تطلبه الوظيفة بما فعلته سابقاً.", "تجنّب الإجابات العامة مثل «جهة مرموقة» دون تفصيل."],
    strengths: "ما أبرز نقاط قوتك؟ وما نقطة تعمل على تطويرها؟",
    strengthsWhy: "يقيس وعيك بنفسك وصدقك.",
    strengthsTips: ["اختر نقطتي قوة لهما علاقة بالوظيفة، ومع كل واحدة مثال من عملك.", "للنقطة التي تطوّرها: اذكر نقطة حقيقية غير جوهرية للوظيفة، وما تفعله لتحسينها."],
    req: (k: string) => `حدّثنا عن خبرتك في «${k}». أعطنا مثالاً من عملك.`,
    reqTool: (k: string) => `كيف استخدمت «${k}» في عملك؟ وما أصعب مهمة نفّذتها به؟`,
    reqSoft: (k: string) => `أعطنا مثالاً على موقف أظهرت فيه «${k}».`,
    reqWhy: "مذكور في متطلبات الإعلان، وغالباً يُسأل عنه مباشرة.",
    reqTips: ["أجب بطريقة STAR: الموقف، والمهمة، وما فعلته أنت تحديداً، والنتيجة.", "ابدأ من السطر المقتبس من سيرتك أدناه، وأضف التفاصيل التي تعرفها أنت."],
    gap: (k: string) => `الإعلان يطلب «${k}». ما خبرتك فيه؟`,
    gapWhy: "يطلبه الإعلان ولا يظهر في سيرتك، فتوقّع أن يُسأل عنه.",
    gapTips: ["كن صادقاً: لا تدّعِ خبرة ليست لديك.", "اذكر أقرب خبرة لديك أو ما تعرفه عنه، ودورة أو تجربة قمت بها إن وُجدت.", "وضّح كيف ستتعلمه بسرعة، مع مثال سابق على مهارة تعلمتها في وقت قصير."],
    exp: (b: string) => `حدّثنا أكثر عن هذا: «${b}»`,
    expWhy: "من سيرتك مباشرة؛ المقابِل يختار ما يلفت نظره ليتأكد منه.",
    expTips: ["كن مستعداً للتفاصيل: حجم العمل، والأدوات، ومن عمل معك، ودورك أنت.", "إن ذكرت رقماً في سيرتك فاعرف كيف حسبته."],
    challenge: "حدّثنا عن موقف صعب أو خلاف في العمل، وكيف تعاملت معه.",
    challengeWhy: "سؤال سلوكي شائع لقياس التعامل مع الضغط والعمل الجماعي.",
    challengeTips: ["اختر موقفاً حقيقياً انتهى بنتيجة جيدة أو بدرس تعلمته.", "ركّز على ما فعلته أنت، ولا تلُم الآخرين."],
    salary: "ما الراتب الذي تتوقعه؟",
    salaryWhy: "يُسأل غالباً في المقابلة الأولى أو مع الموارد البشرية.",
    salaryTips: ["ابحث عن نطاق رواتب هذه الوظيفة في مدينتك قبل المقابلة.", "اذكر نطاقاً لا رقماً واحداً، واسأل عن البدلات والمزايا (السكن، والنقل، والتأمين الطبي)."],
    start: "متى يمكنك المباشرة؟",
    startWhy: "سؤال عملي؛ يرتبط بفترة الإشعار في عقدك الحالي.",
    startTips: ["اعرف فترة الإشعار في عقدك الحالي (غالباً 30 إلى 60 يوماً).", "كن واضحاً ودقيقاً، ولا تعد بموعد لا تستطيع الالتزام به."],
    leave: "لماذا تريد ترك عملك الحالي؟",
    leaveWhy: "يريدون التأكد أن سبب انتقالك منطقي ولن يتكرر عندهم.",
    leaveTips: ["ركّز على ما تبحث عنه (تطور، ومسؤوليات أكبر) لا على ما تهرب منه.", "لا تتحدث بسوء عن جهة عملك الحالية."],
    askThem: [
      "كيف يبدو يوم العمل المعتاد في هذه الوظيفة؟",
      "ما أهم ما تتوقعونه مني في الأشهر الثلاثة الأولى؟",
      "كيف يُقاس النجاح في هذه الوظيفة؟",
      "ما الخطوة التالية في عملية التوظيف، ومتى أتوقع الرد؟",
    ],
  },
  en: {
    intro: "Tell us about yourself.",
    introWhy: "The opener in almost every interview; it tests whether you can summarise your experience in one to two minutes.",
    introTips: (f: { title: string; years: number | null; skills: string[] }) =>
      [
        `Start with your title${f.years ? ` and years of experience (${f.years})` : ""}: "${f.title}".`,
        "Mention one standout achievement from your latest role, with figures if you have them.",
        f.skills.length ? `Link it to your skills closest to the job: ${f.skills.join(", ")}.` : "Link it to what the job needs.",
        "Close with why this job interests you. Don't recite your resume line by line.",
      ],
    why: (title: string, company: string) => `Why do you want the ${title} role${company ? ` at ${company}` : " with us"}?`,
    whyWhy: "They want to see you understand the role and the organisation, and chose it deliberately.",
    whyTips: ["Research the organisation: what it does, recent news, its direction.", "Connect what the role needs with what you've done.", "Avoid generic answers like \"a great company\" without detail."],
    strengths: "What are your main strengths, and one area you're working to improve?",
    strengthsWhy: "Tests self-awareness and honesty.",
    strengthsTips: ["Pick two strengths relevant to the job, each with an example from your work.", "For the improvement area: a real one that isn't core to the job, and what you're doing about it."],
    req: (k: string) => `Tell us about your experience with ${k}. Give an example from your work.`,
    reqTool: (k: string) => `How have you used ${k} in your work, and what was the hardest task you did with it?`,
    reqSoft: (k: string) => `Give an example of a time you showed ${k}.`,
    reqWhy: "It's in the job requirements and is likely to be asked directly.",
    reqTips: ["Answer with STAR: Situation, Task, what YOU did, and the Result.", "Start from the resume line quoted below and add the details you know."],
    gap: (k: string) => `The job asks for ${k}. What's your experience with it?`,
    gapWhy: "The ad asks for it and your resume doesn't show it, so expect the question.",
    gapTips: ["Be honest: don't claim experience you don't have.", "Mention the closest experience you have or what you know about it, and any course or practice.", "Explain how you'll learn it quickly, with an example of a skill you picked up fast."],
    exp: (b: string) => `Tell us more about this: "${b}"`,
    expWhy: "Straight from your resume; interviewers pick what catches their eye to verify it.",
    expTips: ["Be ready for detail: scale, tools, who you worked with, and your own role.", "If your resume states a figure, know how it was calculated."],
    challenge: "Tell us about a difficult situation or disagreement at work and how you handled it.",
    challengeWhy: "A common behavioural question about pressure and teamwork.",
    challengeTips: ["Choose a real situation that ended well or taught you something.", "Focus on what you did; don't blame others."],
    salary: "What salary are you expecting?",
    salaryWhy: "Often asked in the first interview or by HR.",
    salaryTips: ["Research the salary range for this role in your city beforehand.", "Give a range, not a single number, and ask about allowances and benefits (housing, transport, medical)."],
    start: "When can you start?",
    startWhy: "A practical question tied to your current notice period.",
    startTips: ["Know the notice period in your current contract (often 30–60 days).", "Be clear and precise; don't promise a date you can't keep."],
    leave: "Why do you want to leave your current job?",
    leaveWhy: "They want to know your reason is sound and won't repeat with them.",
    leaveTips: ["Focus on what you're moving towards (growth, responsibility), not away from.", "Don't speak badly of your current employer."],
    askThem: [
      "What does a typical day look like in this role?",
      "What would you most expect from me in the first three months?",
      "How is success measured in this role?",
      "What's the next step in the process, and when can I expect to hear back?",
    ],
  },
};

const isTool = (k: JobKeyword) => k.category === "technical" && /[a-z]/i.test(k.term);

export function buildInterviewPlan(doc: ResumeDoc, jobText: string, opts: { jobTitle?: string; company?: string } = {}): InterviewPlan {
  const L = doc.locale;
  const t = T[L];
  const f = resumeFacts(doc);
  const jobTitle = (opts.jobTitle?.trim() || (jobText.trim() ? guessJobTitle(jobText) : "") || f.title || (L === "ar" ? "هذه الوظيفة" : "this role")).slice(0, 150);
  const company = (opts.company ?? "").trim().slice(0, 150);
  const keywords = jobText.trim() ? extractJobKeywords(jobText).slice(0, 12) : [];
  const bullets = resumeBullets(doc);
  const whole = indexText([f.sourceText].join("\n"));
  const questions: Question[] = [];
  const matched: string[] = [];
  const gaps: string[] = [];
  const usedBullets = new Set<string>();

  const matchingSkills = f.skills.filter((s) => keywords.some((k) => keywordFound(indexText(s), k))).slice(0, 3);
  questions.push({ id: "intro", category: "intro", text: t.intro, why: t.introWhy, tips: t.introTips({ title: f.title || jobTitle, years: f.years, skills: matchingSkills.length ? matchingSkills : f.skills.slice(0, 3) }), evidence: bullets.filter((b) => b.achievement).slice(0, 1).map(({ text, context }) => ({ text, context })), star: false });
  questions.push({ id: "why", category: "motivation", text: t.why(jobTitle, company), why: t.whyWhy, tips: t.whyTips, evidence: [], star: false });

  // Requirements from the job ad: the user's evidence, or an honest-gap question
  for (const k of keywords) {
    if (questions.filter((q) => q.category === "requirement" || q.category === "gap").length >= 6) break;
    const ev = bullets.filter((b) => keywordFound(b.idx, k)).sort((a, b) => Number(b.achievement) - Number(a.achievement)).slice(0, 2);
    if (keywordFound(whole, k)) {
      matched.push(k.term);
      ev.forEach((b) => usedBullets.add(b.text));
      const text = k.category === "soft" ? t.reqSoft(k.term) : isTool(k) ? t.reqTool(k.term) : t.req(k.term);
      questions.push({ id: `req:${k.term}`, category: "requirement", text, why: t.reqWhy, tips: t.reqTips, evidence: ev.map(({ text, context }) => ({ text, context })), star: true, keyword: k.term });
    } else if (k.weight >= 2 || k.groupId) {
      gaps.push(k.term);
      questions.push({ id: `gap:${k.term}`, category: "gap", text: t.gap(k.term), why: t.gapWhy, tips: t.gapTips, evidence: [], star: false, keyword: k.term });
    }
  }

  // From the resume itself: achievements first, then responsibilities not yet used
  const fromResume = bullets.filter((b) => !usedBullets.has(b.text)).sort((a, b) => Number(b.achievement) - Number(a.achievement)).slice(0, 2);
  for (const b of fromResume)
    questions.push({ id: `exp:${b.text.slice(0, 40)}`, category: "experience", text: t.exp(b.text), why: t.expWhy, tips: t.expTips, evidence: [{ text: b.text, context: b.context }], star: true });

  questions.push({ id: "strengths", category: "motivation", text: t.strengths, why: t.strengthsWhy, tips: t.strengthsTips, evidence: [], star: false });
  questions.push({ id: "challenge", category: "experience", text: t.challenge, why: t.challengeWhy, tips: t.challengeTips, evidence: [], star: true });
  if (f.current) questions.push({ id: "leave", category: "practical", text: t.leave, why: t.leaveWhy, tips: t.leaveTips, evidence: [], star: false });
  questions.push({ id: "salary", category: "practical", text: t.salary, why: t.salaryWhy, tips: t.salaryTips, evidence: [], star: false });
  questions.push({ id: "start", category: "practical", text: t.start, why: t.startWhy, tips: t.startTips, evidence: [], star: false });

  return { locale: L, jobTitle, company, questions, askThem: t.askThem, matched, gaps, focusTerms: keywords.map((k) => k.term) };
}
