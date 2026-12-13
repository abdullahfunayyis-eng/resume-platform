/**
 * Legal pages content. Draft: describes what the platform actually does and
 * must be reviewed by a qualified lawyer before public launch.
 */
export type LegalSection = { id: string; title: string; paragraphs?: string[]; bullets?: string[] };
export type LegalDoc = { title: string; description: string; updated: string; sections: LegalSection[] };

import { adsConfig } from "@/lib/ads";

const UPDATED = "2026-12-13";
/** The cookie/ads wording follows the real configuration, so the policy never claims "no ads" while ads run. */
const ADS_ON = adsConfig() !== null;

export const privacy: Record<"ar" | "en", LegalDoc> = {
  ar: {
    title: "سياسة الخصوصية",
    description: "كيف نجمع بياناتك ونستخدمها ونحميها في منصة السيرة الذكية.",
    updated: UPDATED,
    sections: [
      {
        id: "intro",
        title: "مقدمة",
        paragraphs: [
          "منصة السيرة الذكية خدمة مجانية لإنشاء السير الذاتية وتحليلها. نحرص على أن نجمع أقل قدر ممكن من البيانات، وأن نستخدمها فقط لتقديم الخدمة لك.",
          "نسعى لمراعاة نظام حماية البيانات الشخصية في المملكة العربية السعودية والأنظمة المماثلة في دول الخليج، ولا تمثل هذه الوثيقة ادعاءً بالامتثال القانوني الكامل قبل مراجعتها من مختص.",
        ],
      },
      {
        id: "data",
        title: "البيانات التي نجمعها",
        bullets: [
          "بيانات الحساب: الاسم والبريد الإلكتروني. كلمة المرور تُحفظ مشفرة لدى مزود خدمة الدخول ولا نطّلع عليها.",
          "محتوى السير الذاتية الذي تدخله: بيانات التواصل والخبرات والتعليم والمهارات وغيرها.",
          "نصوص إعلانات الوظائف التي تضيفها للتحليل، ونتائج التحليل.",
          "خطابات التقديم التي تنشئها، وطلبات التوظيف التي تسجلها للمتابعة (الجهة، والمسمى، والحالة، والتواريخ، وملاحظاتك).",
          "الفحص المجاني دون تسجيل: تُحلَّل السيرة وإعلان الوظيفة لحظة الطلب ثم يُهملان، فلا يُحفظان في قاعدة البيانات ولا يُسجَّل محتواهما.",
          "ملفات السير التي ترفعها للتحليل أو الاستيراد تُقرأ في الذاكرة لحظة الطلب ولا تُحفظ. وإجاباتك في التدريب على المقابلات تبقى على جهازك فقط ولا تُرسل إلينا.",
          "رسائل نموذج «تواصل معنا»: الاسم والبريد ونص الرسالة.",
          "بيانات تقنية محدودة لتشغيل الخدمة وحمايتها، مثل سجلات الأخطاء وعدد الطلبات. لا نسجّل محتوى سيرتك الذاتية في سجلات الأخطاء.",
        ],
      },
      {
        id: "use",
        title: "كيف نستخدم بياناتك",
        bullets: [
          "لإنشاء حسابك وتسجيل دخولك وحفظ سيرك الذاتية.",
          "لعرض سيرتك وتحليلها وتصديرها بناءً على طلبك.",
          "للرد على رسائلك وطلبات الدعم.",
          "لحماية المنصة من إساءة الاستخدام ولقياس الاستخدام العام بأرقام مجمّعة لا تكشف هوية أحد.",
        ],
        paragraphs: ["لا نبيع بياناتك، ولا نعرض إعلانات، ولا نشارك بياناتك مع أي طرف لأغراض تسويقية."],
      },
      {
        id: "ai",
        title: "الذكاء الاصطناعي",
        paragraphs: [
          "تعمل ميزات التحليل الأساسية بمحرك داخلي في المنصة. إذا فُعّلت مستقبلاً ميزات تستعين بمزود ذكاء اصطناعي خارجي، فلن يُرسل محتوى سيرتك إليه إلا بعد موافقتك الصريحة، ويمكنك سحب الموافقة في أي وقت.",
          "لا نستخدم بيانات السير الذاتية لتدريب نماذج ذكاء اصطناعي خارجية دون موافقة صريحة منك.",
        ],
      },
      {
        id: "providers",
        title: "مزودو الخدمة ومكان حفظ البيانات",
        bullets: [
          "Supabase: قاعدة البيانات وخدمة تسجيل الدخول. تُحفظ البيانات حالياً على خوادم في مدينة مومباي بالهند.",
          "Vercel: استضافة الموقع وتشغيله. قد تمر الطلبات عبر خوادمها في مناطق مختلفة لتسريع الموقع.",
        ],
        paragraphs: [
          "يعني ذلك أن بياناتك قد تُعالج خارج المملكة العربية السعودية. نختار مزودين يطبقون معايير أمان معروفة، ونقتصر على ما يلزم لتشغيل الخدمة.",
        ],
      },
      {
        id: "cookies",
        title: "ملفات تعريف الارتباط (Cookies)",
        paragraphs: [
          "نستخدم ملفات ضرورية: ملف لإبقائك مسجّلاً الدخول، وملف لتذكّر لغتك المفضلة.",
          ADS_ON
            ? "تعرض بعض الصفحات العامة (الرئيسية، والقوالب، والفحص المجاني، والأدلة) إعلانات من Google AdSense. قد تستخدم Google وشركاؤها ملفات تعريف الارتباط لعرض الإعلانات وقياسها، ولتخصيصها بناءً على زياراتك السابقة لهذا الموقع ومواقع أخرى. يمكنك إيقاف الإعلانات المخصصة من إعدادات الإعلانات في Google (adssettings.google.com)، ومعرفة المزيد في صفحة Google عن استخدام البيانات (policies.google.com/technologies/partner-sites). ويُطلب من الزوار في أوروبا والمملكة المتحدة وسويسرا الموافقة قبل أي تخصيص."
            : "لا نستخدم حالياً ملفات إعلانية أو ملفات تتبع من أطراف خارجية.",
          "لا تظهر أي إعلانات ولا تعمل أي سكربتات إعلانية داخل حسابك (المحرر، والتقارير، والخطابات، والطلبات)، ولا يُشارك محتوى سيرتك مع أي جهة إعلانية.",
        ],
      },
      {
        id: "security",
        title: "حماية البيانات",
        bullets: [
          "كل الاتصالات مشفرة عبر HTTPS.",
          "قاعدة البيانات محمية بقواعد تمنع أي مستخدم من قراءة بيانات مستخدم آخر.",
          "فريق الإدارة يرى إحصائيات مجمّعة فقط، ولا يطّلع على محتوى سيرك الذاتية.",
          "لا يُحتفظ بالملفات التي ترفعها للتحليل بعد استخراج النص منها.",
        ],
      },
      {
        id: "rights",
        title: "حقوقك",
        bullets: [
          "الاطلاع على بياناتك وتصحيحها في أي وقت من داخل حسابك.",
          "تنزيل نسخة من جميع بياناتك.",
          "حذف حسابك وجميع بياناته نهائياً.",
          "سحب موافقتك على أي معالجة اختيارية.",
        ],
        paragraphs: [
          "يمكنك تعديل بياناتك وتنزيل نسخة كاملة منها (ملف JSON) وحذف حسابك نهائياً مباشرة من «إعدادات الحساب». يتم الحذف فوراً ويشمل السير والتحليلات والخطابات والطلبات، ويبقى في سجل التشغيل أثر مجهول الهوية بأن حساباً حُذف دون أي بيانات شخصية. ولأي طلب آخر استخدم صفحة «تواصل معنا».",
        ],
      },
      {
        id: "retention",
        title: "مدة الاحتفاظ بالبيانات",
        paragraphs: [
          "نحتفظ ببيانات حسابك وسيرك الذاتية ما دام حسابك قائماً، وتُحذف كلها عند حذف الحساب. نحتفظ برسائل التواصل المدة اللازمة للرد عليها ومتابعتها فقط.",
        ],
      },
      {
        id: "age",
        title: "الفئة العمرية",
        paragraphs: ["المنصة موجهة لمن بلغوا 18 عاماً فأكثر من الباحثين عن عمل."],
      },
      {
        id: "changes",
        title: "التعديلات والتواصل",
        paragraphs: [
          "قد نحدّث هذه السياسة عند تغيّر طريقة عمل المنصة، وسنوضح تاريخ آخر تحديث أعلى الصفحة. لأي سؤال عن خصوصيتك، تواصل معنا عبر صفحة «تواصل معنا».",
        ],
      },
    ],
  },
  en: {
    title: "Privacy policy",
    description: "How Smart Resume collects, uses and protects your data.",
    updated: UPDATED,
    sections: [
      {
        id: "intro",
        title: "Introduction",
        paragraphs: [
          "Smart Resume is a free service for building and checking resumes. We collect as little data as possible and use it only to provide the service to you.",
          "We aim to respect Saudi Arabia's Personal Data Protection Law and similar laws in the GCC. This document is not a claim of full legal compliance until it has been reviewed by a specialist.",
        ],
      },
      {
        id: "data",
        title: "Data we collect",
        bullets: [
          "Account data: your name and email. Your password is stored encrypted by our sign-in provider and is never visible to us.",
          "The resume content you enter: contact details, experience, education, skills and so on.",
          "Job postings you add for analysis, and the analysis results.",
          "Cover letters you create, and job applications you track (company, title, status, dates and your notes).",
          "Free check without an account: your resume and the job ad are analyzed at the time of the request and then discarded; they aren't saved to the database and their content isn't logged.",
          "Resume files you upload for analysis or import are read in memory at the time of the request and never stored. Your interview practice answers stay on your device and are never sent to us.",
          "Contact form messages: your name, email and message.",
          "Limited technical data needed to run and protect the service, such as error logs and request counts. We never write your resume content to error logs.",
        ],
      },
      {
        id: "use",
        title: "How we use your data",
        bullets: [
          "To create your account, sign you in and save your resumes.",
          "To display, analyse and export your resume when you ask us to.",
          "To reply to your messages and support requests.",
          "To protect the platform from abuse and to measure overall usage with aggregated numbers that identify no one.",
        ],
        paragraphs: ["We don't sell your data, show ads, or share your data with anyone for marketing."],
      },
      {
        id: "ai",
        title: "Artificial intelligence",
        paragraphs: [
          "Core analysis features run on the platform's own engine. If features that use an external AI provider are enabled in future, your resume content will only be sent to it with your explicit consent, which you can withdraw at any time.",
          "We don't use resume data to train external AI models without your explicit consent.",
        ],
      },
      {
        id: "providers",
        title: "Service providers and data location",
        bullets: [
          "Supabase: database and sign-in. Data is currently stored on servers in Mumbai, India.",
          "Vercel: website hosting. Requests may pass through its servers in different regions to speed the site up.",
        ],
        paragraphs: [
          "This means your data may be processed outside Saudi Arabia. We choose providers with recognised security standards and share only what's needed to run the service.",
        ],
      },
      {
        id: "cookies",
        title: "Cookies",
        paragraphs: [
          "We use essential cookies: one to keep you signed in and one to remember your language.",
          ADS_ON
            ? "Some public pages (home, templates, the free check and the guides) show ads from Google AdSense. Google and its partners may use cookies to serve and measure ads and to personalize them based on your previous visits to this and other sites. You can turn off personalized ads in Google's Ad Settings (adssettings.google.com) and learn more at policies.google.com/technologies/partner-sites. Visitors in the EEA, the UK and Switzerland are asked for consent before any personalization."
            : "We don't currently use advertising or third-party tracking cookies.",
          "No ads appear and no ad scripts run inside your account (editor, reports, letters, applications), and your resume content is never shared with any advertiser.",
        ],
      },
      {
        id: "security",
        title: "Security",
        bullets: [
          "All connections are encrypted with HTTPS.",
          "Database rules prevent any user from reading another user's data.",
          "Administrators only see aggregated statistics, never the content of your resumes.",
          "Files you upload for analysis are not kept after their text is extracted.",
        ],
      },
      {
        id: "rights",
        title: "Your rights",
        bullets: [
          "View and correct your data at any time from your account.",
          "Download a copy of all your data.",
          "Permanently delete your account and all its data.",
          "Withdraw consent for any optional processing.",
        ],
        paragraphs: [
          "You can edit your data, download a full copy (JSON file) and permanently delete your account directly in Account settings. Deletion is immediate and covers resumes, analyses, letters and applications; the activity log keeps only an anonymous record that an account was deleted, with no personal data. For any other request, use the Contact page.",
        ],
      },
      {
        id: "retention",
        title: "Data retention",
        paragraphs: [
          "We keep your account and resumes for as long as your account exists, and delete them all when the account is deleted. Contact messages are kept only as long as needed to reply and follow up.",
        ],
      },
      { id: "age", title: "Age", paragraphs: ["The platform is intended for job seekers aged 18 and over."] },
      {
        id: "changes",
        title: "Changes and contact",
        paragraphs: [
          "We may update this policy when the way the platform works changes; the last-updated date is shown at the top. For any privacy question, reach us through the Contact page.",
        ],
      },
    ],
  },
};

export const terms: Record<"ar" | "en", LegalDoc> = {
  ar: {
    title: "الشروط والأحكام",
    description: "شروط استخدام منصة السيرة الذكية.",
    updated: UPDATED,
    sections: [
      { id: "accept", title: "قبول الشروط", paragraphs: ["باستخدامك المنصة أو إنشاء حساب فيها، فإنك توافق على هذه الشروط وعلى سياسة الخصوصية."] },
      {
        id: "service",
        title: "الخدمة",
        paragraphs: [
          "تقدم المنصة أدوات مجانية لإنشاء السير الذاتية وتحليل توافقها مع إعلانات الوظائف وتحسين صياغتها. لا توجد اشتراكات أو رسوم.",
          "قد نطوّر الخدمة أو نعدّل ميزاتها أو نوقف بعضها مؤقتاً للصيانة، ونحرص على عدم فقدان بياناتك.",
        ],
      },
      {
        id: "ats",
        title: "نتائج التحليل",
        paragraphs: [
          "درجة التوافق والتوصيات تقديرية ومحسوبة بمحرك المنصة الخاص. لا تمثل نتيجة أي نظام توظيف بعينه، ولا تضمن اجتياز أنظمة ATS أو الحصول على مقابلة أو وظيفة.",
        ],
      },
      {
        id: "content",
        title: "مسؤوليتك عن المحتوى",
        bullets: [
          "أنت مسؤول عن صحة المعلومات التي تضعها في سيرتك الذاتية.",
          "لا تضف خبرات أو شهادات أو إنجازات غير حقيقية. أدوات المساعدة في المنصة لا تخترع معلومات، وعليك مراجعة أي اقتراح قبل اعتماده.",
          "لا تضع بيانات أشخاص آخرين دون إذنهم.",
        ],
      },
      {
        id: "use",
        title: "الاستخدام المقبول",
        bullets: [
          "عدم محاولة الوصول إلى بيانات مستخدمين آخرين أو تعطيل المنصة.",
          "عدم استخدام المنصة بشكل آلي أو مفرط يضر بالخدمة.",
          "عدم رفع ملفات ضارة أو محتوى مخالف للأنظمة.",
        ],
        paragraphs: ["يحق لنا إيقاف أي حساب يخالف هذه الشروط."],
      },
      {
        id: "ownership",
        title: "ملكية المحتوى",
        paragraphs: [
          "محتوى سيرتك الذاتية ملك لك. نحتاج فقط إلى حفظه ومعالجته لتقديم الخدمة لك، ولا نستخدمه لأي غرض آخر. تصميم المنصة وقوالبها ملك للمنصة، ويحق لك استخدام القوالب في سيرك الذاتية دون قيود.",
        ],
      },
      {
        id: "account",
        title: "حسابك",
        paragraphs: [
          "حافظ على سرية كلمة المرور. يمكنك حذف حسابك في أي وقت، وتُحذف معه جميع بياناتك نهائياً.",
        ],
      },
      {
        id: "liability",
        title: "حدود المسؤولية",
        paragraphs: [
          "تُقدّم المنصة مجاناً «كما هي». نبذل جهدنا لتكون دقيقة ومتاحة، لكننا لا نضمن خلوها من الأخطاء أو الانقطاع، ولا نتحمل مسؤولية قرارات التوظيف التي تتخذها جهات أخرى.",
        ],
      },
      {
        id: "law",
        title: "الأنظمة المطبقة",
        paragraphs: ["تخضع هذه الشروط لأنظمة المملكة العربية السعودية."],
      },
      {
        id: "changes",
        title: "تعديل الشروط",
        paragraphs: ["قد نحدّث هذه الشروط، ونوضح تاريخ آخر تحديث أعلى الصفحة. استمرارك في استخدام المنصة بعد التحديث يعني موافقتك عليه."],
      },
    ],
  },
  en: {
    title: "Terms & conditions",
    description: "Terms of use for Smart Resume.",
    updated: UPDATED,
    sections: [
      { id: "accept", title: "Accepting the terms", paragraphs: ["By using the platform or creating an account, you agree to these terms and to the privacy policy."] },
      {
        id: "service",
        title: "The service",
        paragraphs: [
          "The platform provides free tools to build resumes, check how well they match job postings and improve their wording. There are no subscriptions or fees.",
          "We may develop the service, change its features or pause parts of it for maintenance, while taking care not to lose your data.",
        ],
      },
      {
        id: "ats",
        title: "Analysis results",
        paragraphs: [
          "Match scores and recommendations are estimates calculated by the platform's own engine. They don't represent the result of any specific hiring system and don't guarantee passing an ATS, getting an interview or getting a job.",
        ],
      },
      {
        id: "content",
        title: "Your responsibility for content",
        bullets: [
          "You're responsible for the accuracy of the information in your resume.",
          "Don't add experience, certificates or achievements that aren't real. The platform's assistant tools don't invent information, and you must review any suggestion before accepting it.",
          "Don't add other people's personal data without their permission.",
        ],
      },
      {
        id: "use",
        title: "Acceptable use",
        bullets: [
          "Don't try to access other users' data or disrupt the platform.",
          "Don't use the platform in automated or excessive ways that harm the service.",
          "Don't upload malicious files or unlawful content.",
        ],
        paragraphs: ["We may suspend any account that breaks these terms."],
      },
      {
        id: "ownership",
        title: "Ownership",
        paragraphs: [
          "Your resume content belongs to you. We only store and process it to provide the service to you, and use it for nothing else. The platform's design and templates belong to the platform; you may use the templates in your resumes without restriction.",
        ],
      },
      {
        id: "account",
        title: "Your account",
        paragraphs: ["Keep your password confidential. You can delete your account at any time, and all its data is permanently deleted with it."],
      },
      {
        id: "liability",
        title: "Limitation of liability",
        paragraphs: [
          "The platform is provided free of charge “as is”. We do our best to keep it accurate and available, but we can't guarantee it will be error-free or uninterrupted, and we aren't responsible for hiring decisions made by others.",
        ],
      },
      { id: "law", title: "Governing law", paragraphs: ["These terms are governed by the laws of the Kingdom of Saudi Arabia."] },
      {
        id: "changes",
        title: "Changes to the terms",
        paragraphs: ["We may update these terms and will show the last-updated date at the top. Continuing to use the platform after an update means you accept it."],
      },
    ],
  },
};
