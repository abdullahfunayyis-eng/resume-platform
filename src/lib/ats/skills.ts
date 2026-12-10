/**
 * Bilingual skills dictionary. Each group lists equivalent terms (Arabic,
 * English, abbreviations); a group matches when ANY of its terms appears.
 * Focused on Saudi/GCC job ads. Extend freely — order inside a group sets the
 * label shown to users (first term in the resume's language wins).
 */
export type SkillCategory = "tool" | "technical" | "domain" | "certification" | "language" | "soft";
export type SkillGroup = { id: string; category: SkillCategory; ar: string[]; en: string[] };

const g = (id: string, category: SkillCategory, ar: string[], en: string[]): SkillGroup => ({ id, category, ar, en });

export const SKILL_GROUPS: SkillGroup[] = [
  // Office & productivity
  g("excel", "tool", ["اكسل", "إكسل", "مايكروسوفت اكسل"], ["excel", "microsoft excel", "ms excel", "spreadsheets"]),
  g("word", "tool", ["مايكروسوفت وورد"], ["microsoft word", "ms word"]),
  g("powerpoint", "tool", ["باوربوينت", "بوربوينت"], ["powerpoint", "power point"]),
  g("ms-office", "tool", ["مايكروسوفت أوفيس", "حزمة أوفيس", "برامج الأوفيس", "ميكروسوفت أوفيس"], ["microsoft office", "ms office", "office 365", "microsoft 365"]),
  g("outlook", "tool", ["أوتلوك"], ["outlook"]),
  g("google-workspace", "tool", ["جوجل وورك سبيس"], ["google workspace", "g suite", "google sheets"]),
  // ERP / business systems
  g("sap", "tool", ["ساب"], ["sap", "sap fico", "sap s/4hana", "s/4hana"]),
  g("oracle-erp", "tool", ["أوراكل"], ["oracle erp", "oracle financials", "oracle ebs", "oracle fusion"]),
  g("odoo", "tool", ["أودو"], ["odoo"]),
  g("ms-dynamics", "tool", ["مايكروسوفت داينامكس"], ["dynamics 365", "microsoft dynamics", "navision"]),
  g("quickbooks", "tool", ["كويك بوكس"], ["quickbooks"]),
  g("erp", "tool", ["أنظمة تخطيط الموارد", "نظام ERP"], ["erp", "erp systems"]),
  g("crm", "tool", ["إدارة علاقات العملاء"], ["crm", "salesforce", "hubspot"]),
  // Saudi / GCC government systems
  g("gosi", "domain", ["التأمينات الاجتماعية"], ["gosi"]),
  g("qiwa", "domain", ["منصة قوى"], ["qiwa"]),
  g("mudad", "domain", ["منصة مدد"], ["mudad", "wps", "wage protection"]),
  g("muqeem", "domain", ["منصة مقيم"], ["muqeem"]),
  g("absher", "domain", ["أبشر"], ["absher"]),
  g("nitaqat", "domain", ["نطاقات", "نسبة السعودة", "نسب السعودة", "برنامج نطاقات", "التوطين"], ["nitaqat", "saudization"]),
  g("zatca", "domain", ["الزكاة والضريبة", "هيئة الزكاة", "زاتكا", "الفوترة الإلكترونية", "فاتورة"], ["zatca", "e-invoicing", "fatoora"]),
  g("saudi-labor-law", "domain", ["نظام العمل السعودي", "نظام العمل"], ["saudi labor law", "labor law", "labour law"]),
  g("etimad", "domain", ["منصة اعتماد"], ["etimad"]),
  // Finance & accounting
  g("accounting", "domain", ["المحاسبة", "محاسبة"], ["accounting"]),
  g("financial-statements", "domain", ["القوائم المالية", "التقارير المالية"], ["financial statements", "financial reporting"]),
  g("ifrs", "domain", ["المعايير الدولية للتقارير المالية"], ["ifrs", "gaap"]),
  g("vat", "domain", ["ضريبة القيمة المضافة", "الضريبة"], ["vat", "value added tax"]),
  g("zakat", "domain", ["الزكاة"], ["zakat"]),
  g("audit", "domain", ["المراجعة الداخلية", "مراجعة داخلية", "التدقيق الداخلي", "تدقيق الحسابات", "مراجعة الحسابات", "المراجعة الخارجية", "المراجع الداخلي"], ["audit", "auditing", "internal audit", "auditor"]),
  g("budgeting", "domain", ["الميزانيات", "الموازنة", "إعداد الميزانية", "الموازنات"], ["budgeting", "budget", "forecasting"]),
  g("reconciliation", "domain", ["التسويات البنكية", "التسويات"], ["bank reconciliation", "reconciliation"]),
  g("payroll", "domain", ["الرواتب", "مسيرات الرواتب", "كشوف الرواتب"], ["payroll"]),
  g("accounts-payable", "domain", ["الذمم الدائنة", "حسابات الدائنين"], ["accounts payable"]),
  g("accounts-receivable", "domain", ["الذمم المدينة", "حسابات المدينين", "التحصيل"], ["accounts receivable", "collections"]),
  g("financial-analysis", "domain", ["التحليل المالي"], ["financial analysis", "financial modeling", "financial modelling"]),
  g("cost-accounting", "domain", ["محاسبة التكاليف"], ["cost accounting"]),
  g("month-end", "domain", ["الإقفال الشهري", "الإقفال المالي"], ["month-end close", "month end closing", "closing"]),
  // HR
  g("recruitment", "domain", ["التوظيف", "الاستقطاب", "استقطاب المواهب"], ["recruitment", "recruiting", "talent acquisition", "recruiter"]),
  g("onboarding", "domain", ["التهيئة", "تهيئة الموظفين الجدد"], ["onboarding"]),
  g("employee-relations", "domain", ["علاقات الموظفين", "شؤون الموظفين"], ["employee relations", "personnel"]),
  g("performance-management", "domain", ["إدارة الأداء", "تقييم الأداء"], ["performance management", "performance appraisal"]),
  g("training-development", "domain", ["التدريب والتطوير", "التطوير المهني"], ["training and development", "learning and development", "l&d"]),
  g("compensation", "domain", ["التعويضات والمزايا", "التعويضات"], ["compensation and benefits", "compensation", "benefits"]),
  g("hris", "tool", ["نظام الموارد البشرية", "أنظمة الموارد البشرية", "جسر", "منصة جسر"], ["hris", "workday", "successfactors", "bayzat", "jisr"]),
  // Admin & operations
  g("office-management", "domain", ["إدارة المكاتب", "الشؤون الإدارية", "الأعمال المكتبية"], ["office management", "office administration", "administration"]),
  g("document-control", "domain", ["إدارة الوثائق", "الأرشفة", "ضبط الوثائق", "الأرشيف"], ["document control", "archiving", "records management"]),
  g("procurement", "domain", ["المشتريات", "الشراء", "التوريد", "المناقصات"], ["procurement", "purchasing", "sourcing", "tendering"]),
  g("purchase-orders", "domain", ["طلبات الشراء", "أوامر الشراء", "أمر الشراء"], ["purchase orders", "purchase order", "purchase requisitions"]),
  g("quotations", "domain", ["عروض الأسعار", "طلب عروض أسعار"], ["quotations", "rfq", "request for quotation"]),
  g("vendors", "domain", ["الموردين", "إدارة الموردين", "تقييم الموردين"], ["vendor management", "supplier management", "suppliers", "vendors"]),
  g("supply-chain", "domain", ["سلاسل الإمداد", "سلسلة الإمداد", "اللوجستيات", "الخدمات اللوجستية"], ["supply chain", "logistics"]),
  g("inventory", "domain", ["المخزون", "إدارة المخزون", "المستودعات"], ["inventory", "inventory management", "warehouse"]),
  g("customer-service", "domain", ["خدمة العملاء"], ["customer service", "customer support", "customer care"]),
  g("project-management", "domain", ["إدارة المشاريع", "ادارة مشاريع"], ["project management", "project manager"]),
  g("agile", "domain", ["أجايل", "سكرم"], ["agile", "scrum", "kanban"]),
  // Sales & marketing
  g("sales", "domain", ["المبيعات"], ["sales", "business development", "b2b", "b2c"]),
  g("digital-marketing", "domain", ["التسويق الرقمي", "التسويق الإلكتروني"], ["digital marketing", "online marketing"]),
  g("social-media", "domain", ["وسائل التواصل الاجتماعي", "السوشال ميديا", "التواصل الاجتماعي"], ["social media", "social media marketing"]),
  g("seo", "domain", ["تحسين محركات البحث"], ["seo", "search engine optimization", "sem", "google ads"]),
  g("content", "domain", ["صناعة المحتوى", "كتابة المحتوى"], ["content creation", "content writing", "copywriting"]),
  g("market-research", "domain", ["أبحاث السوق", "دراسة السوق"], ["market research"]),
  // Tech / data
  g("python", "technical", ["بايثون"], ["python"]),
  g("javascript", "technical", ["جافاسكربت"], ["javascript", "js", "typescript"]),
  g("react", "technical", ["رياكت"], ["react", "react.js", "reactjs", "next.js", "nextjs"]),
  g("node", "technical", [], ["node.js", "nodejs", "express"]),
  g("java", "technical", ["جافا"], ["java", "spring boot", "spring"]),
  g("csharp", "technical", [], ["c#", ".net", "asp.net", "dotnet"]),
  g("php", "technical", [], ["php", "laravel"]),
  g("sql", "technical", ["قواعد البيانات"], ["sql", "mysql", "postgresql", "sql server", "databases"]),
  g("data-analysis", "technical", ["تحليل البيانات"], ["data analysis", "data analytics", "analytics"]),
  g("power-bi", "tool", ["باور بي آي"], ["power bi", "powerbi", "tableau"]),
  g("machine-learning", "technical", ["تعلم الآلة", "الذكاء الاصطناعي"], ["machine learning", "artificial intelligence", "ai", "deep learning"]),
  g("cloud", "technical", ["الحوسبة السحابية"], ["aws", "azure", "google cloud", "gcp", "cloud computing"]),
  g("devops", "technical", [], ["devops", "docker", "kubernetes", "ci/cd", "git"]),
  g("networking", "technical", ["الشبكات"], ["networking", "network administration", "tcp/ip"]),
  g("cybersecurity", "technical", ["الأمن السيبراني", "أمن المعلومات"], ["cybersecurity", "information security", "cyber security"]),
  g("it-support", "technical", ["الدعم الفني"], ["it support", "technical support", "helpdesk", "help desk"]),
  g("web-development", "technical", ["تطوير المواقع", "برمجة المواقع", "تطوير الويب"], ["web development", "front-end", "frontend", "back-end", "backend", "full stack"]),
  g("mobile-development", "technical", ["تطوير التطبيقات"], ["mobile development", "flutter", "swift", "kotlin", "android", "ios"]),
  g("autocad", "tool", ["أوتوكاد"], ["autocad", "revit", "civil 3d"]),
  g("primavera", "tool", ["بريمافيرا"], ["primavera", "p6", "ms project", "microsoft project"]),
  g("design-tools", "tool", ["فوتوشوب", "إليستريتور"], ["photoshop", "illustrator", "figma", "adobe creative suite"]),
  // Engineering / HSE
  g("hse", "domain", ["الصحة والسلامة", "السلامة المهنية", "الأمن والسلامة"], ["hse", "health and safety", "occupational safety", "osha", "nebosh"]),
  g("quality", "domain", ["الجودة", "ضبط الجودة", "ضمان الجودة"], ["quality assurance", "quality control", "qa", "qc", "iso 9001"]),
  g("maintenance", "domain", ["الصيانة"], ["maintenance", "preventive maintenance"]),
  // Certifications
  g("pmp", "certification", ["شهادة إدارة المشاريع الاحترافية"], ["pmp", "capm", "prince2"]),
  g("socpa", "certification", ["زمالة الهيئة السعودية للمراجعين والمحاسبين", "الهيئة السعودية للمراجعين والمحاسبين"], ["socpa"]),
  g("cpa", "certification", ["زمالة المحاسبين القانونيين"], ["cpa", "cma", "acca", "cia", "cfa"]),
  g("hr-cert", "certification", [], ["shrm", "shrm-cp", "cipd", "phr", "aphr"]),
  g("it-cert", "certification", [], ["ccna", "itil", "comptia", "aws certified", "cissp", "mcsa"]),
  // Languages
  g("lang-en", "language", ["الإنجليزية", "اللغة الإنجليزية", "انجليزي"], ["english"]),
  g("lang-ar", "language", ["العربية", "اللغة العربية", "عربي"], ["arabic"]),
  // Soft skills (lower weight)
  g("communication", "soft", ["مهارات التواصل", "التواصل الفعال", "مهارات الاتصال"], ["communication skills", "communication"]),
  g("teamwork", "soft", ["العمل الجماعي", "العمل ضمن فريق", "روح الفريق"], ["teamwork", "team player", "collaboration"]),
  g("leadership", "soft", ["القيادة", "مهارات قيادية"], ["leadership", "team leadership"]),
  g("problem-solving", "soft", ["حل المشكلات", "حل المشاكل"], ["problem solving", "problem-solving"]),
  g("time-management", "soft", ["إدارة الوقت", "تنظيم الوقت"], ["time management"]),
  g("attention-detail", "soft", ["الاهتمام بالتفاصيل", "الدقة في العمل"], ["attention to detail", "detail oriented", "detail-oriented"]),
  g("negotiation", "soft", ["التفاوض", "مهارات التفاوض"], ["negotiation"]),
  g("analytical", "soft", ["التفكير التحليلي", "مهارات تحليلية"], ["analytical skills", "analytical thinking", "critical thinking"]),
];
