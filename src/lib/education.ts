import { z } from "zod";

const requiredText = (label: string, max = 500) =>
  z.string().trim().min(1, `${label} міндетті`).max(max, `${label} ${max} таңбадан аспауы керек`);

export const educationTypes = ["school", "college", "university"] as const;
export type EducationType = (typeof educationTypes)[number];

const lessonFormFields = z.object({
  subject: requiredText("Пән", 100),
  grade: requiredText("Сынып", 20),
  educationType: z.enum(educationTypes).default("school"),
  language: z.enum(["kk", "ru"]).default("kk"),
  topic: requiredText("Сабақ тақырыбы", 180),
  section: z.string().trim().max(160).default(""),
  learningObjective: z.string().trim().max(500).default(""),
  lessonObjective: z.string().trim().max(500).default(""),
  teacher: z.string().trim().max(140).default(""),
  date: z.string().trim().max(10).default(""),
  duration: z.coerce.number().int().min(20).max(120).default(45),
  studentCount: z.coerce.number().int().min(0).max(60).default(0),
  teachingMethods: z.string().trim().max(500).default(""),
  assessmentMethods: z.string().trim().max(500).default(""),
  studentLevel: z.string().trim().max(250).default(""),
  specialNeeds: z.string().trim().max(500).default(""),
  resources: z.string().trim().max(500).default(""),
  comment: z.string().trim().max(1000).default(""),
  sourceText: z.string().max(50000).default(""),
});

function validateLessonGrade(
  value: { grade: string; educationType: EducationType },
  context: z.RefinementCtx,
) {
  const grade = Number(value.grade);
  const maximum = value.educationType === "school" ? 11 : 4;
  if (!Number.isInteger(grade) || grade < 1 || grade > maximum) {
    context.addIssue({
      code: "custom",
      path: ["grade"],
      message: value.educationType === "school"
        ? "Сыныпты 1–11 аралығынан таңдаңыз."
        : "Курсты 1–4 аралығынан таңдаңыз.",
    });
  }
}

export const lessonFormSchema = lessonFormFields.superRefine(validateLessonGrade);
export type LessonFormInput = z.input<typeof lessonFormSchema>;
export type LessonForm = z.output<typeof lessonFormSchema>;

export const openLessonFormats = [
  "Дәстүрлі ашық сабақ",
  "Интерактивті ашық сабақ",
  "Зерттеу сабағы",
  "Топтық жұмысқа негізделген сабақ",
  "Жобалық сабақ",
  "Пікірталас сабағы",
  "Кіріктірілген сабақ",
] as const;

export const openLessonFormSchema = lessonFormFields.extend({
  format: z.enum(openLessonFormats),
  technologies: z.string().trim().min(1, "Оқыту технологияларын көрсетіңіз").max(500),
}).superRefine(validateLessonGrade);

export type OpenLessonForm = z.output<typeof openLessonFormSchema>;

export interface LessonStage {
  phase: "Сабақтың басы" | "Сабақтың ортасы" | "Сабақтың соңы";
  title: string;
  minutes: number;
  teacherAction: string;
  studentAction: string;
  assessment: string;
  descriptors?: string;
  differentiation?: string;
  reflection?: string;
  resources: string;
}

export interface LessonPlanDocument {
  documentType: "ҚМЖ";
  title: string;
  subject: string;
  section: string;
  date: string;
  teacher: string;
  grade: string;
  educationType?: EducationType;
  studentCount: number;
  learningObjective: string;
  lessonObjective: string;
  duration: number;
  stages: LessonStage[];
  sourceNotice: string;
}

export interface OpenLessonDocument {
  documentType: "Ашық сабақ";
  title: string;
  subject: string;
  grade: string;
  educationType?: EducationType;
  teacher: string;
  date: string;
  studentCount: number;
  topic: string;
  learningObjective: string;
  lessonObjective: string;
  duration: number;
  format: (typeof openLessonFormats)[number];
  stages: LessonStage[];
  sourceNotice: string;
}

const lessonStageSchema = z.object({
  phase: z.enum(["Сабақтың басы", "Сабақтың ортасы", "Сабақтың соңы"]),
  title: requiredText("Кезең атауы", 180),
  minutes: z.number().int().min(0).max(120),
  teacherAction: requiredText("Педагог әрекеті", 2000),
  studentAction: requiredText("Оқушы әрекеті", 2000),
  assessment: requiredText("Бағалау", 1200),
  descriptors: z.string().trim().max(1200).optional(),
  differentiation: z.string().trim().max(1200).optional(),
  reflection: z.string().trim().max(1200).optional(),
  resources: z.string().max(500),
});

export const lessonPlanDocumentSchema = z.object({
  documentType: z.literal("ҚМЖ"),
  title: requiredText("Жоспар атауы", 220),
  subject: requiredText("Пән", 100),
  section: z.string().trim().max(160).default(""),
  date: z.string().trim().max(10).default(""),
  teacher: z.string().trim().max(140).default(""),
  grade: requiredText("Сынып", 20),
  educationType: z.enum(educationTypes).optional(),
  studentCount: z.number().int().min(0).max(60),
  learningObjective: z.string().trim().max(500).default(""),
  lessonObjective: z.string().trim().max(500).default(""),
  duration: z.number().int().min(30).max(120),
  stages: z.array(lessonStageSchema).min(1),
  sourceNotice: requiredText("Дереккөз туралы ескерту", 500),
});

export const openLessonDocumentSchema = z.object({
  documentType: z.literal("Ашық сабақ"),
  title: requiredText("Сабақ атауы", 220),
  subject: requiredText("Пән", 100),
  grade: requiredText("Сынып", 20),
  educationType: z.enum(educationTypes).optional(),
  teacher: z.string().trim().max(140).default(""),
  date: z.string().trim().max(10).default(""),
  studentCount: z.number().int().min(0).max(60),
  topic: requiredText("Тақырып", 180),
  learningObjective: requiredText("Оқу мақсаты", 500),
  lessonObjective: requiredText("Сабақ мақсаты", 500),
  duration: z.number().int().min(30).max(120),
  format: z.enum(openLessonFormats),
  stages: z.array(lessonStageSchema).min(1),
  sourceNotice: requiredText("Дереккөз туралы ескерту", 500),
});

export const questionTypes = [
  "Бір дұрыс жауап",
  "Бірнеше дұрыс жауап",
  "Дұрыс / бұрыс",
  "Қысқа жауап",
  "Сәйкестендіру",
  "Бос орынды толтыру",
] as const;

export const quizDifficulty = ["Жеңіл", "Орташа", "Күрделі", "Аралас"] as const;

export const quizSetupSchema = z.object({
  title: requiredText("Тест атауы", 160),
  subject: requiredText("Пән", 100),
  grade: requiredText("Сынып", 20),
  topic: requiredText("Тақырып", 180),
  learningObjective: requiredText("Оқу мақсаты", 500),
  questionCount: z.coerce.number().int().min(1).max(40),
  difficulty: z.enum(quizDifficulty),
  timeLimitSeconds: z.coerce.number().int().min(0).max(3600),
  questionTypes: z.array(z.enum(questionTypes)).min(1, "Кемінде бір тапсырма түрін таңдаңыз"),
  pointsPerQuestion: z.coerce.number().min(0.5).max(100),
  sourceText: z.string().max(50000).default(""),
  sourceName: z.string().max(180).default(""),
});

export type QuizSetup = z.output<typeof quizSetupSchema>;

export const questionOptionSchema = z.object({
  id: z.string().min(1).max(20),
  text: requiredText("Жауап нұсқасы", 500),
});

export const quizQuestionSchema = z.object({
  id: z.string().min(1),
  type: z.enum(questionTypes),
  prompt: requiredText("Сұрақ", 1200),
  options: z.array(questionOptionSchema).max(8),
  correctAnswers: z.array(z.string().min(1)).min(1).max(8),
  explanation: requiredText("Түсіндірме", 1000),
  difficulty: z.enum(["Жеңіл", "Орташа", "Күрделі"]),
  points: z.number().min(0.5).max(100),
  evidence: requiredText("Дереккөз дәлелі", 5000),
  sourceName: z.string().max(180).default(""),
});

export type QuizQuestion = z.output<typeof quizQuestionSchema>;

export interface QuizDocument {
  documentType: "Сұрақтар";
  title: string;
  subject: string;
  grade: string;
  topic: string;
  learningObjective: string;
  timeLimitSeconds: number;
  questions: QuizQuestion[];
}

export const quizDocumentSchema = z.object({
  documentType: z.literal("Сұрақтар"),
  title: requiredText("Тест атауы", 160),
  subject: requiredText("Пән", 100),
  grade: requiredText("Сынып", 20),
  topic: requiredText("Тақырып", 180),
  learningObjective: requiredText("Оқу мақсаты", 500),
  timeLimitSeconds: z.number().int().min(0).max(3600),
  questions: z.array(quizQuestionSchema).min(1).max(40),
});

export interface SubjectMethodGuide {
  key: string;
  names: string[];
  focus: string;
  sourceTask: string;
  pairedTask: string;
  groupTask: string;
  independentTask: string;
}

export const subjectMethodGuides: SubjectMethodGuide[] = [
  {
    key: "history",
    names: ["Қазақстан тарихы", "Дүниежүзі тарихы", "тарих"],
    focus: "дереккөзді талдау, уақыт пен себеп-салдар байланысын ажырату",
    sourceTask: "Оқулықтағы немесе жүктелген дереккөздегі уақыт, тұлға және оқиғаны бөліп, тек мәтінде бар мәліметке сүйеніп түсіндіріңіз.",
    pairedTask: "Дереккөздегі екі тұжырымды салыстырып, ұқсастығы мен айырмасын нақты дәйексөзбен белгілеңіз.",
    groupTask: "Топтар дереккөздегі себеп, оқиға және салдарды дәлелмен жіктеп, уақыт сызығын құрастырады.",
    independentTask: "Дереккөзге сүйенген қысқа қорытынды жазыңыз; мәтінде жоқ тарихи деректі қоспаңыз.",
  },
  {
    key: "language",
    names: ["Қазақ тілі", "Орыс тілі", "Ағылшын тілі", "тілі"],
    focus: "тілдік бірліктерді тану, тілдік норма және мәтінмен жұмыс",
    sourceTask: "Берілген мәтіннен оқу мақсатына сәйкес тілдік бірліктерді тауып, олардың сөйлемдегі қызметін белгілеңіз.",
    pairedTask: "Жұппен мәтіндегі тілдік үлгіні талдап, сол үлгіні қолданып жаңа сөйлем құрастырыңыз.",
    groupTask: "Топтар мәтінді тілдік белгілері бойынша жіктеп, мысалдарын постерде көрсетеді.",
    independentTask: "Тақырыпқа сай қысқа сөйлем не мәтін құрастырып, оқу мақсатына сәйкес тілдік белгіні өзіңіз тексеріңіз.",
  },
  {
    key: "literature",
    names: ["Қазақ әдебиеті", "Әдебиет"],
    focus: "мәтін мазмұнын түсіну, кейіпкер әрекетін дәлелмен талдау және көркемдік ерекшелікті байқау",
    sourceTask: "Оқылған үзіндіден кейіпкер әрекетін немесе көркемдік детальді тауып, мәтіндегі дәлелмен түсіндіріңіз.",
    pairedTask: "Кейіпкер әрекетіне екі түрлі көзқарас ұсынған жұптар мәтіннен дәйексөз келтіреді.",
    groupTask: "Топтар берілген үзіндінің композициясын немесе кейіпкер байланысын дәйексөздер арқылы картаға түсіреді.",
    independentTask: "Үзіндіге сүйеніп, кейіпкер не автор ойы туралы шағын пікір жазыңыз.",
  },
  {
    key: "geography",
    names: ["География"],
    focus: "картадан ақпарат оқу, кеңістіктік байланыс және табиғи не әлеуметтік үдерісті түсіндіру",
    sourceTask: "Картадан немесе жүктелген материалдан нысанды тауып, оның орнын картадағы дәлелмен сипаттаңыз.",
    pairedTask: "Жұппен екі нысанның картадағы орнын салыстырып, кеңістіктік айырмасын түсіндіріңіз.",
    groupTask: "Топтар карта мен дерек кестесіндегі ақпаратты біріктіріп, тақырыпқа қатысты қорытынды жасайды.",
    independentTask: "Картадағы бір нысанды таңдап, орналасу ерекшелігін оқу мақсатына сай түсіндіріңіз.",
  },
  {
    key: "biology",
    names: ["Биология"],
    focus: "биологиялық құрылым мен үдерісті модельдеу, ағза деңгейлерін ажырату және дерекке сүйену",
    sourceTask: "Сызба не мәтіндегі биологиялық құрылымдарды атап, олардың арасындағы байланысты материалға сүйеніп көрсетіңіз.",
    pairedTask: "Жұппен үдерістің кірісін, негізгі кезеңін және нәтижесін сызбаға түсіріңіз.",
    groupTask: "Топтар үдерістің себеп-салдар тізбегін жасап, әр кезеңді берілген материалмен негіздейді.",
    independentTask: "Бір биологиялық ұғымды өз сөзіңізбен түсіндіріп, берілген сызбадан дәлел келтіріңіз.",
  },
  {
    key: "physics",
    names: ["Физика"],
    focus: "құбылысты модельдеу, шамалар мен өлшем бірліктерін ажырату және есептің шешімін негіздеу",
    sourceTask: "Берілген жағдайдан физикалық шамалар мен белгілі мәндерді анықтап, өлшем бірліктерін көрсетіңіз.",
    pairedTask: "Жұппен есептің шешу жолын салыстырып, пайдаланылған формула мен өлшем бірлігін тексеріңіз.",
    groupTask: "Топтар құбылыстың моделін сызбаға түсіріп, өз шешімін бастапқы берілгендермен негіздейді.",
    independentTask: "Берілген шамаларға сүйеніп есептің шешімін жазыңыз; материалда жоқ тұрақтыны ойдан қоспаңыз.",
  },
  {
    key: "chemistry",
    names: ["Химия"],
    focus: "зат құрамы мен қасиетін салыстыру, химиялық белгілерді түсіндіру және қауіпсіздік ережелері",
    sourceTask: "Материалда берілген заттар мен қасиеттерді кестеге түсіріп, айырмашылығын дәлелмен түсіндіріңіз.",
    pairedTask: "Жұппен берілген модельдегі реагент пен өнімді ажыратып, тек көрсетілген теңдеуді талдаңыз.",
    groupTask: "Топтар заттың қасиетін берілген дерекпен байланыстырып, қауіпсіздік қадамын көрсетеді.",
    independentTask: "Берілген зат не үдеріс туралы бір қорытынды жазып, оны бастапқы материалмен негіздеңіз.",
  },
  {
    key: "mathematics",
    names: ["Математика", "Алгебра", "Геометрия"],
    focus: "есеп шығару стратегиясы, математикалық өрнек пен дәлелдеу",
    sourceTask: "Берілген есептен белгілі шамалар мен сұралған нәтижені бөліп, шешу жоспарын құрыңыз.",
    pairedTask: "Жұппен екі шешу жолын салыстырып, әр қадамның дұрыстығын кері есептеу арқылы тексеріңіз.",
    groupTask: "Топтар есептің шешімін кезеңдерге бөліп, қолданылған амалдың себебін түсіндіреді.",
    independentTask: "Есепті жеке шығарып, жауабын бастапқы шартқа қойып тексеріңіз.",
  },
  {
    key: "informatics",
    names: ["Информатика"],
    focus: "алгоритмдік ойлау, деректі өңдеу және шешімді тестілеу",
    sourceTask: "Берілген алгоритмнен кіріс, қадамдар және нәтиже бөліктерін белгілеңіз.",
    pairedTask: "Жұппен алгоритмнің бір қадамын трассалап, аралық мәндерді кестеге түсіріңіз.",
    groupTask: "Топтар шешім алгоритмін құрып, оны бірнеше кіріс дерегімен тексереді.",
    independentTask: "Қарапайым псевдокод не блок-схема жасап, кемінде бір шеткі жағдаймен тексеріңіз.",
  },
  {
    key: "generic",
    names: [],
    focus: "оқу мақсатына сәйкес ақпаратты іріктеу, түсіндіру және қолдану",
    sourceTask: "Оқулықтан немесе мұғалім жүктеген материалдан оқу мақсатына қатысты негізгі ақпаратты тауып, дәйек келтіріңіз.",
    pairedTask: "Жұппен екі жауапты салыстырып, ортақ тұжырымды берілген материалмен негіздеңіз.",
    groupTask: "Топтар тақырып бойынша берілген деректі жіктеп, қорытындысын дәлелмен ұсынады.",
    independentTask: "Оқу мақсатына сай жеке жауап құрастырып, пайдаланған дерегіңізді көрсетіңіз.",
  },
];

export function getSubjectGuide(subject: string) {
  const normalized = subject.toLocaleLowerCase("kk").trim();
  return subjectMethodGuides.find((guide) =>
    guide.names.some((name) => normalized.includes(name.toLocaleLowerCase("kk"))),
  ) || subjectMethodGuides[subjectMethodGuides.length - 1];
}

function distributeMinutes(total: number, weights: number[]) {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  const base = weights.map((weight) => Math.floor((total * weight) / weightSum));
  let remainder = total - base.reduce((sum, item) => sum + item, 0);
  const order = weights
    .map((weight, index) => ({ index, fraction: ((total * weight) / weightSum) % 1 }))
    .sort((left, right) => right.fraction - left.fraction);
  for (const item of order) {
    if (remainder <= 0) break;
    base[item.index] += 1;
    remainder -= 1;
  }
  return base;
}

export function buildLessonPlan(input: LessonForm): LessonPlanDocument {
  const guide = getSubjectGuide(input.subject);
  const methods = input.teachingMethods || "жеке талдау, жұптық тексеру, қалыптастырушы бағалау";
  const assessment = input.assessmentMethods || `Оқу мақсатына сай критерийлер: ${input.lessonObjective}`;
  const times = distributeMinutes(input.duration, [8, 12, 20, 17, 18, 15, 10]);
  const stages: LessonStage[] = [
    {
      phase: "Сабақтың басы",
      title: "Ұйымдастыру және мақсат қою",
      minutes: times[0],
      teacherAction: `Сыныптың дайындығын тексеріп, ${input.topic} тақырыбы мен оқу мақсатын таныстырады. ${input.comment ? `Назарға: ${input.comment}` : ""}`,
      studentAction: `Құралдарын дайындайды, оқу мақсатын оқып, ${input.topic} туралы бастапқы білімін бір сөйлеммен жазады.`,
      assessment: "Бастапқы түсінікті диагностикалау: ауызша жауап не қысқа жазба.",
      descriptors: "Бастапқы жауапта тақырыпқа қатысты кемінде бір идея айтады; сұрағын нақты тұжырымдайды.",
      differentiation: "Қолдау: көрнекі тірек сөздер беріледі. Кеңейту: білімге байланысты нақты мысал қосады.",
      reflection: "Бүгінгі тақырып бойынша білемін/білгім келеді айдарлары бойынша өзін-өзі тексереді.",
      resources: input.resources || "Оқу мақсаты жазылған тақта/слайд.",
    },
    {
      phase: "Сабақтың басы",
      title: "Алдыңғы білімді еске түсіру",
      minutes: times[1],
      teacherAction: `«Білемін — білгім келеді» сұрағын қойып, ${input.topic} тақырыбына қажетті алдыңғы білімді анықтайды.`,
      studentAction: `Жеке ойланып, жұпта жауаптарын салыстырады; белгісіз терминді сұрақ ретінде жазады.`,
      assessment: "Мұғалімнің бақылауы және ауызша нақтылау.",
      descriptors: "Алдыңғы білімге қатысты екі тұжырымның дұрыстығын айтады; белгісіз ұғымды сұрақ етіп көрсетеді.",
      differentiation: "Қолдау: жұптық тапсырма беріледі. Кеңейту: ұғымдар арасындағы байланысқа дәлел ұсынады.",
      reflection: "Қандай алдыңғы білімі жаңа тақырыпқа тірек болғанын бір сөйлеммен анықтайды.",
      resources: input.resources || "Тақырып карточкасы.",
    },
    {
      phase: "Сабақтың ортасы",
      title: "Жаңа материал және дерекпен жұмыс",
      minutes: times[2],
      teacherAction: `${input.subject} пәніне тән тәсіл: ${guide.sourceTask} Оқу материалының қай бөлігін қолданатынын көрсетіп, негізгі ойды модельдейді.`,
      studentAction: `Берілген оқу материалынан ${input.learningObjective} мақсатына қатысты дәлел тауып, белгіленген тірек сөздерді түсіндіреді.`,
      assessment: `«${input.learningObjective}» мақсатына сәйкестігі және дәлелді табуы бойынша жедел кері байланыс.`,
      descriptors: "1) Материалдан міндетті ұғымды анықтайды; 2) оқу мақсатына сай дәлел келтіреді; 3) негізгі ойды қысқаша түсіндіреді.",
      differentiation: "Қолдау: мәтіннен іздеу тіректері беріледі. Кеңейту: екі деректің байланысын өз тұжырымымен негіздейді.",
      reflection: "Жаңа ұғымды өз сөзімен сипаттап, түсініксіз қалған бір тұсты белгілейді.",
      resources: input.sourceText ? "Мұғалім жүктеген материал." : input.resources || "Мұғалім таңдаған оқулық/сенімді дереккөз.",
    },
    {
      phase: "Сабақтың ортасы",
      title: "Жұптық қолдану",
      minutes: times[3],
      teacherAction: `${guide.pairedTask} ${methods} әдісімен жұптарды аралап, түсінбеген қадамға бағыттаушы сұрақ береді.`,
      studentAction: `Жұппен тапсырманы орындайды, әр тұжырымға мәтіннен немесе есеп шартынан дәлел келтіреді.`,
      assessment: "Өзара бағалау: дәлелдің сәйкестігі және оқу мақсатына жақындығы.",
      descriptors: "Тапсырма шартын дұрыс түсінеді; дұрыс жауапты дәлелмен негіздейді; жұптасының жауабына құрметті кері байланыс береді.",
      differentiation: "Қолдау: қадамды үлгі парақ беріледі. Кеңейту: басқа шешімді салыстырып артықшылығын дәлелдейді.",
      reflection: "Жұптағы ең пайдалы идеяны және өзіне күрделі болған қадамын атап шығады.",
      resources: input.resources || "Жұмыс парағы, тақта.",
    },
    {
      phase: "Сабақтың ортасы",
      title: "Сараланған жеке жұмыс",
      minutes: times[4],
      teacherAction: `${guide.independentTask} ${input.studentLevel ? `Оқушы деңгейіне бейімдеу: ${input.studentLevel}.` : "Қолдауды қажет ететін оқушыға тірек сөз/қадам үлгісін, ал ілгері оқушыға дәлелді кеңейтуді ұсынады."} ${input.specialNeeds ? `ЕБҚ бейімдеуі: ${input.specialNeeds}.` : ""}`,
      studentAction: "Деңгейіне сай нұсқаны таңдап жеке орындайды; қажет кезде берілген тірекке сүйеніп, нәтижесін тексереді.",
      assessment: `Дескрипторлар: 1) ${input.learningObjective} мақсатына қатысты негізгі дәлелді табады; 2) жауапты түсіндіреді; 3) шешімін тексереді. Бағалау әдісі: ${assessment}.`,
      descriptors: `1) ${input.learningObjective} бойынша негізгі нәтижені көрсетеді; 2) жауабын бір дәлелмен негіздейді; 3) тексеру қадамын орындайды.`,
      differentiation: input.studentLevel
        ? `Оқушы деңгейіне бейімдеу: ${input.studentLevel}. Қажет оқушыларға тірек тіреккеледі, ілгері оқушыларға кеңейтілген дәлел беріледі.`
        : "Қолдау: тірек сөздер және қадам үлгісі беріледі. Кеңейту: қосымша терең талдау/күрделі есеп ұсынылады.",
      reflection: "Тапсырманы қаншалықты өз бетінше орындағанын және келесі қадамын белгілейді.",
      resources: input.resources || "Деңгейлік тапсырма парағы.",
    },
    {
      phase: "Сабақтың ортасы",
      title: "Топтық бекіту",
      minutes: times[5],
      teacherAction: `${guide.groupTask} Топтарға рөл бөліп, барлық оқушының қатысуын бақылайды.`,
      studentAction: `Топта нәтижені біріктіріп, ${input.lessonObjective} мақсатына қалай жеткенін дәлелмен түсіндіреді.`,
      assessment: "Критерийлер: тақырыпқа сәйкестік, дәлел, ынтымақтастық. Дескриптор бойынша кері байланыс.",
      descriptors: "Тақырыпқа сай негізгі ойды біріктіреді; дәлел келтіреді; топ мүшелерінің үлесін көрсетеді.",
      differentiation: "Қолдау: топта рөлдерді берілген үлгімен бөлу. Кеңейту: қорытындыны басқа контексте қолдану.",
      reflection: "Топ шешімін оқу мақсатына сәйкес бағалап, өнімді жақсарту үшін бір ұсыныс айтады.",
      resources: input.resources || "Постер/дәптер, бағалау парағы.",
    },
    {
      phase: "Сабақтың соңы",
      title: "Қорытынды және рефлексия",
      minutes: times[6],
      teacherAction: "Оқу мақсатына қайта оралып, қысқа шығу билеті арқылы түсінгенін тексереді. Келесі қадамды хабарлайды.",
      studentAction: "«Бүгін білдім / әлі сұрағым бар» үлгісімен өз оқуын бағалап, бір нақты тұжырым жазады.",
      assessment: `Шығу билеті: ${input.learningObjective} мақсатына қатысты дәлел, бір сұрақ, өзін-өзі бағалау.`,
      descriptors: "Негізгі оқу мақсатына сай қорытынды айтады; түсініксіз сұрағын нақты сипаттайды; келесі қадамды белгілейді.",
      differentiation: "Қолдау: сөйлемнің басталуы немесе суретті таңдау беріледі. Кеңейту: қорытындыны жаңа мысалмен жалғастырады.",
      reflection: "«Бүгін білдім / әлі түсіндіруім керек / келесі қадам» үш пункті бойынша өз оқуын бағалайды.",
      resources: input.resources || "Шығу билеті.",
    },
  ];

  return {
    documentType: "ҚМЖ",
    title: `Қысқа мерзімді жоспар: ${input.topic}`,
    subject: input.subject,
    section: input.section,
    date: input.date,
    teacher: input.teacher,
    grade: input.grade,
    studentCount: input.studentCount,
    learningObjective: input.learningObjective,
    lessonObjective: input.lessonObjective,
    duration: input.duration,
    stages,
    sourceNotice: input.sourceText
      ? "Оқу материалы мұғалім жүктеген мәтін негізінде қолданылды. ҚМЖ мазмұнын мұғалім тексеруі қажет."
      : "Нақты оқу деректері берілмегендіктен, пәндік кезеңдер оқу мақсатына сай құрылым ретінде берілді. Фактілерді мұғалім таңдаған оқулықпен тексеріңіз.",
  };
}

export function buildOpenLesson(input: OpenLessonForm): OpenLessonDocument {
  const guide = getSubjectGuide(input.subject);
  const formatActivity: Record<(typeof openLessonFormats)[number], string> = {
    "Дәстүрлі ашық сабақ": "Мұғалімнің түсіндіруі мен оқушының кезектескен жеке тапсырмаларын үйлестіреді.",
    "Интерактивті ашық сабақ": "Қысқа цифрлық жауап, жедел пікір және сыныптың ортақ талқылауын кезең-кезеңімен қолданады.",
    "Зерттеу сабағы": "Зерттеу сұрағын қойып, болжамды дерекпен тексеріп, дәлелге сүйенген қорытынды жасатады.",
    "Топтық жұмысқа негізделген сабақ": "Әр топқа зерттеу рөлін бөліп, өзара тәуелді тапсырмалар мен ортақ өнім ұйымдастырады.",
    "Жобалық сабақ": "Оқу мақсатына сай шағын өнімді жоспарлау, жасау және критериймен таныстыру кезеңдерін ұйымдастырады.",
    "Пікірталас сабағы": "Дәлел, қарсы дәлел және қорытынды құрылымымен құрметті пікір алмасуды жүргізеді.",
    "Кіріктірілген сабақ": "Екі пәннің мазмұнын ортақ оқу мақсаты мен бірлескен нәтижеге байланыстырады.",
  };
  const times = distributeMinutes(input.duration, [5, 6, 5, 5, 12, 12, 10, 12, 12, 8, 7, 4, 2]);
  const names = [
    "Сабақтың тақырыбын ашу",
    "Мотивация",
    "Қызығушылықты ояту",
    "Мақсат қою",
    "Жаңа материал",
    "Интерактивті тапсырмалар",
    "Топтық жұмыс",
    "Жұптық жұмыс",
    "Жеке жұмыс және саралау",
    "Қалыптастырушы бағалау",
    "Рефлексия",
    "Қорытынды",
    "Келесі қадам",
  ];
  const materials = input.resources || input.sourceText ? "Мұғалім жүктеген материал және көрсетілген ресурстар." : "Мұғалім таңдаған оқулық, тақта, дәптер.";
  const action = `${formatActivity[input.format]} ${input.technologies}.`;
  const stages = names.map((title, index): LessonStage => {
    const phase: LessonStage["phase"] = index < 4 ? "Сабақтың басы" : index < 10 ? "Сабақтың ортасы" : "Сабақтың соңы";
    const task = index === 4 ? guide.sourceTask :
      index === 5 ? guide.sourceTask :
      index === 6 ? guide.groupTask :
      index === 7 ? guide.pairedTask :
      index === 8 ? guide.independentTask :
      `«${input.topic}» тақырыбындағы ${input.learningObjective} мақсатына сай жауапты дәлелмен тексеріңіз.`;
    return {
      phase,
      title,
      minutes: times[index],
      teacherAction: index === 0
        ? `Сабақты «${input.topic}» тақырыбын ашатын сұрақпен бастайды. ${action}`
        : index === 3
          ? `Оқу мақсатын бірге нақтылап, табыс критерийлерін түсіндіреді: ${input.lessonObjective}`
          : `${task} ${action}`,
      studentAction: index === 0
        ? `Тақырыпқа қатысты бастапқы болжамын айтып, сұрағын ұсынады. ${input.studentCount} оқушының әрқайсысына ойлануға уақыт беріледі.`
        : index === 10
          ? "«Екі жұлдыз, бір тілек» не шығу билеті арқылы оқуын бағалап, нақты келесі қадам жазады."
          : `Тапсырманы ${input.topic} және оқу мақсатына байланысты орындайды; жауабын сыныпқа түсіндіріп, дәлел келтіреді.`,
      assessment: index === 9
        ? `Критерий: ${input.learningObjective}. Дескриптор: негізгі дәлелді табады; тұжырымын түсіндіреді; жұмысын тексереді.`
        : "Мұғалімнің бақылауы, нақтылаушы сұрақ және оқушының өзін-өзі бағалауы.",
      descriptors: index === 9
        ? `1) ${input.learningObjective} мақсатына сай дәлел келтіреді; 2) тұжырымын түсіндіреді; 3) тексеру әдісін қолданады.`
        : `Тапсырманың тақырыпқа сәйкестігін көрсетеді; кемінде бір дәлел келтіреді; өз жауабын тексереді.`,
      differentiation: index === 8
        ? `Қолдау: тірек сөздер/қадам үлгісі; жеке бейімдеу: ${input.specialNeeds || "қажеттілікке қарай көмек нұсқасы"}; кеңейту: күрделірек дәлел/контекст.`
        : "Қолдау: анық нұсқаулық және тірек сұрақ; кеңейту: қосымша дәлел, жалпылау немесе тәуелсіз қолдану.",
      reflection: index === 10
        ? "Екі нәтиже және бір сұрақ/келесі қадам арқылы өз оқуын бағалайды."
        : "Осы кезеңдегі ең маңызды нәтиже мен әлі нақтылау керек бір қадамды қысқаша айтады.",
      resources: materials,
    };
  });
  return {
    documentType: "Ашық сабақ",
    title: `${input.format}: ${input.topic}`,
    subject: input.subject,
    grade: input.grade,
    teacher: input.teacher,
    date: input.date,
    studentCount: input.studentCount,
    topic: input.topic,
    learningObjective: input.learningObjective,
    lessonObjective: input.lessonObjective,
    duration: input.duration,
    format: input.format,
    stages,
    sourceNotice: input.sourceText
      ? "Жоспар мұғалім жүктеген оқу материалына сүйенетін тапсырмалармен құрылған. Фактілерді тексеру жауапкершілігі мұғалімде."
      : "Нақты дереккөз берілмеді; оқиға/тұлға/формула сияқты тексерілетін фактілер ойдан қосылған жоқ.",
  };
}
