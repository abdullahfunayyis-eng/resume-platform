import { normalizeText, stem } from "./normalize";

const AR = `في من على الى إلى عن مع او أو و ثم ان أن إن كان كانت يكون تكون هذا هذه ذلك تلك هو هي هم نحن انت انا التي الذي الذين اللذين ما ماذا لا لم لن قد كل بعض اي أي غير بين حتى عند عندما لدى لدي لديه لديها لديك حول ضمن خلال بعد قبل فوق تحت حيث كما مثل ايضا أيضا جدا فقط او اما أما هناك هنا يتم تم سوف وفق وفقا وذلك عبر لكل منها منه فيها فيه عليها عليه لها له بها به ذات ذو التى الى`;
const AR_JOB = `اجاده إجادة اتقان الحصول حصول اعداد إعداد متابعه متابعة نظام انظمه أنظمة اول أول ثاني اداء أداء قسم ادارة الادارة نوع دوام كامل جزئي مقر الرياض جده جدة الدمام مكه المدينه السعوديه السعودية المملكه شهادة شهاده درجه درجة تخصص التخصص خبره خبرات سنوات سنه سنين عام اعوام مهارات مهاره القدره قدره العمل عمل وظيفه الوظيفه الوظيفي الوظيفيه مطلوب مطلوبه المتقدم المرشح مرشح يفضل يجب ممتاز ممتازه جيد جيده عالي عاليه قويه قوي الشركه شركه فريق مجال المجال المسؤوليات مسؤوليات المهام مهام المتطلبات متطلبات المؤهلات مؤهلات الشروط شروط الواجبات اللازمه لازم مناسب مناسبه اقل يقل تقل الاقل الاقل لا ذات صله علاقه بيئه فرصه نبحث نحن نبحث عن تقديم التقديم الراتب مزايا`;
const EN = `a an the and or but if of to in on at by for with from as is are was were be been being it its this that these those we you they he she i our your their his her them us not no nor so than too very can will would should could may might must shall do does did have has had having into over under about above below between through during before after while within without per via etc e.g i.e`;
const EN_JOB = `hiring hire building build apps app degree field knowledge-of proficiency proficient familiarity familiar using use full time full-time part-time based location riyadh jeddah dammam saudi arabia ksa experience experienced years year skills skill ability able strong excellent good great knowledge understanding required requirements requirement preferred plus job role position candidate candidates company team work working responsibilities responsibility duties duty qualifications qualification minimum least apply applicants opportunity environment looking seeking join new including include includes etc related relevant proven demonstrated solid`;

const toSet = (s: string) => new Set(s.split(/\s+/).filter(Boolean).map(normalizeText));
export const STOPWORDS = new Set([...toSet(AR), ...toSet(EN)]);
/** Generic job-ad words: never keywords on their own. */
export const JOB_WORDS = new Set([...toSet(AR_JOB), ...toSet(EN_JOB)]);
/** Same lists, stemmed — catches «ومتابعة», «بالإدارة», "hires"… */
export const IGNORED_STEMS = new Set([...STOPWORDS, ...JOB_WORDS].map(stem));
/** True when a (normalised) token is too generic to be a keyword. */
export const isGeneric = (t: string) => STOPWORDS.has(t) || JOB_WORDS.has(t) || IGNORED_STEMS.has(stem(t));
