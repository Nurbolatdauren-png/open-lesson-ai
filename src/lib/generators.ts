import type { ProjectSection, ProjectType } from "@/lib/projects";

export interface GeneratorField {
  name: string;
  label: string;
  placeholder?: string;
  type?: "text" | "number" | "date" | "textarea" | "select";
  required?: boolean;
  options?: string[];
  min?: number;
  max?: number;
}

export interface GeneratorConfig {
  type: ProjectType;
  title: string;
  description: string;
  icon: string;
  fields: GeneratorField[];
}

const commonFields: GeneratorField[] = [
  { name: "subject", label: "Пән", placeholder: "Мысалы: Қазақстан тарихы", required: true },
  { name: "grade", label: "Сынып", placeholder: "7", required: true },
  { name: "topic", label: "Сабақ тақырыбы", placeholder: "Сабақ тақырыбын жазыңыз", required: true },
  { name: "goal", label: "Оқу мақсаты", placeholder: "Оқу мақсатын енгізіңіз", type: "textarea", required: true },
];

export const generatorConfigs: Record<string, GeneratorConfig> = {
  planner: {
    type: "ҚМЖ",
    title: "ҚМЖ жасау",
    description: "Сабақ мақсаты мен оқу мақсатына сай қысқа мерзімді жоспар құрастырыңыз.",
    icon: "📘",
    fields: [
      ...commonFields,
      { name: "lessonGoal", label: "Сабақ мақсаты", placeholder: "Сабақ соңында оқушы...", type: "textarea", required: true },
      { name: "duration", label: "Сабақ ұзақтығы (минут)", type: "number", min: 20, max: 120, required: true },
      { name: "teacher", label: "Мұғалімнің аты-жөні", placeholder: "Аты-жөніңіз" },
      { name: "date", label: "Күні", type: "date" },
      { name: "methods", label: "Оқыту әдістері", placeholder: "Ой қозғау, топтық жұмыс..." },
      { name: "extra", label: "Қосымша ақпарат", placeholder: "Қажет болса, қосымша мәлімет жазыңыз", type: "textarea" },
    ],
  },
  "open-lesson": {
    type: "Ашық сабақ",
    title: "Ашық сабақ жасау",
    description: "Қызықты, интерактивті және оқушыны белсенді қатыстыратын ашық сабақ жоспары.",
    icon: "🎓",
    fields: [
      ...commonFields,
      { name: "lessonGoal", label: "Сабақ мақсаты", placeholder: "Сабақ мақсатын енгізіңіз", type: "textarea", required: true },
      { name: "duration", label: "Сабақ ұзақтығы (минут)", type: "number", min: 20, max: 120, required: true },
      { name: "methods", label: "Оқыту әдістері", placeholder: "Қолданылатын әдістер" },
      { name: "extra", label: "Қосымша ақпарат", placeholder: "Қосымша мәлімет", type: "textarea" },
    ],
  },
  presentation: {
    type: "Презентация",
    title: "Презентация жасау",
    description: "Әр слайдқа тақырып, қысқа мазмұн, визуал идея және қорытынды дайындаңыз.",
    icon: "🖥️",
    fields: [
      { name: "topic", label: "Тақырып", placeholder: "Презентация тақырыбы", required: true },
      { name: "subject", label: "Пән", placeholder: "Пән атауы", required: true },
      { name: "grade", label: "Сынып", placeholder: "7", required: true },
      { name: "slideCount", label: "Слайд саны", type: "number", min: 3, max: 20, required: true },
      { name: "style", label: "Стиль", type: "select", options: ["Заманауи минимализм", "Ғылыми", "Жарқын әрі балаларға арналған", "Классикалық"] },
      { name: "goal", label: "Оқу мақсаты", placeholder: "Қандай білім беру нәтижесі көзделеді?", type: "textarea" },
    ],
  },
  tasks: {
    type: "Тапсырма",
    title: "Тапсырма құрастыру",
    description: "Әртүрлі форматтағы тапсырмаларды дұрыс жауап және түсіндірмесімен жасаңыз.",
    icon: "🧩",
    fields: [
      { name: "subject", label: "Пән", placeholder: "Пән атауы", required: true },
      { name: "grade", label: "Сынып", placeholder: "7", required: true },
      { name: "topic", label: "Тақырып", placeholder: "Тапсырма тақырыбы", required: true },
      { name: "difficulty", label: "Қиындық деңгейі", type: "select", options: ["Жеңіл", "Орташа", "Күрделі"] },
      { name: "count", label: "Тапсырма саны", type: "number", min: 1, max: 12, required: true },
    ],
  },
  quiz: {
    type: "Тест",
    title: "Тест жасау",
    description: "Жауап кілті мен түсіндірмесі бар қалыптастырушы бағалау тестін әзірлеңіз.",
    icon: "✅",
    fields: [
      { name: "subject", label: "Пән", placeholder: "Пән атауы", required: true },
      { name: "grade", label: "Сынып", placeholder: "7", required: true },
      { name: "topic", label: "Тақырып", placeholder: "Тест тақырыбы", required: true },
      { name: "difficulty", label: "Қиындық деңгейі", type: "select", options: ["Жеңіл", "Орташа", "Күрделі"] },
      { name: "count", label: "Сұрақ саны", type: "number", min: 3, max: 20, required: true },
      { name: "goal", label: "Оқу мақсаты", placeholder: "Тексерілетін оқу мақсаты", type: "textarea" },
    ],
  },
};

function value(form: Record<string, string>, name: string, fallback: string) {
  return form[name]?.trim() || fallback;
}

function makePlanner(form: Record<string, string>): ProjectSection[] {
  const topic = value(form, "topic", "сабақ тақырыбы");
  const methods = value(form, "methods", "сұрақ-жауап, жұптық және топтық жұмыс");
  const duration = Number(form.duration) || 45;
  const teacher = value(form, "teacher", "Мұғалім");
  const date = value(form, "date", "Күні көрсетілмеген");
  const criteria = `• ${topic} бойынша негізгі ұғымдарды түсіндіреді\n• Білімін тапсырманы орындауда қолданады\n• Өз ойын дәлелмен жеткізеді`;
  const descriptor = "• Негізгі ақпаратты анықтайды\n• Тапсырманы нұсқаулыққа сай орындайды\n• Жауабын мысалмен негіздейді";
  return [
    { title: "Сабақтың басы", content: `${form.grade || ""}-сынып · ${value(form, "subject", "Пән")} · ${date} · Сабақ ұзақтығы: ${duration} минут. Сабақтың мақсаты мен күтілетін нәтижесін таныстыру.` },
    { title: "Ұйымдастыру кезеңі (3 мин)", content: `Сәлемдесу, қатысымды белгілеу, жағымды психологиялық ахуал қалыптастыру. Мұғалім: ${teacher}.` },
    { title: "Үй тапсырмасын тексеру (5 мин)", content: "«Өзара сұрақ» әдісі: оқушылар алдыңғы тақырып бойынша жұпта бір-біріне сұрақ қойып, жауапты қысқаша түсіндіреді. Қалыптастырушы мадақтау беріледі." },
    { title: "Жаңа сабақ (10 мин)", content: `Оқу мақсаты: ${value(form, "goal", "Оқу мақсаты көрсетілмеген")}\n\n${value(form, "lessonGoal", `Оқушылар ${topic} тақырыбы бойынша негізгі ұғымдарды түсініп, қолданады.`)}` },
    { title: "Жаңа тақырыпты түсіндіру", content: `Мұғалім ${topic} тақырыбының негізгі ұғымдарын түсіндіріп, мысалдар ұсынады. Оқушылар тірек сөздерді жазып алады. Әдістер: ${methods}.` },
    { title: "Жеке жұмыс (7 мин)", content: `«Ойлан және жаз» тапсырмасы: ${topic} бойынша негізгі сұраққа жеке жауап жазып, оқу мақсатына жеткенін дәлелдейтін мысал келтір.` },
    { title: "Жұптық жұмыс (7 мин)", content: `Жұпта жауаптарды салыстырып, ${methods} әдістерінің бірін қолданып, ортақ тұжырым жасаңыз. Бірін-бірі «Екі жұлдыз, бір тілек» әдісімен бағалайды.` },
    { title: "Топтық жұмыс (7 мин)", content: `Топтарға ${topic} тақырыбының қырларын зерттеу тапсырмасы беріледі. Постер не қысқа таныстырылым жасап, шешімін сыныпқа ұсыныңыз.` },
    { title: "Бағалау критерийлері", content: `${criteria}\n\nБағалау: дескриптор бойынша өзін-өзі және өзара бағалау.` },
    { title: "Дескрипторлар", content: descriptor },
    { title: "Сабақты бекіту (4 мин)", content: `«Бір сөйлеммен қорытындыла» әдісі: ${topic} туралы маңызды түсінікті айтып, бір нақты мысал келтір.` },
    { title: "Кері байланыс (2 мин)", content: "«Бағдаршам» әдісі: жасыл — толық түсіндім; сары — сұрағым бар; қызыл — қосымша көмек керек. Келесі қадамды белгілеңіз." },
    { title: "Үй тапсырмасы", content: `${topic} тақырыбы бойынша оқу материалын қайталап, күнделікті өмірден бір мысал тауып келіңіз. Қосымша: ${value(form, "extra", "тақырыпқа қатысты шағын шығармашылық жұмыс")}.` },
  ];
}

function makeOpenLesson(form: Record<string, string>): ProjectSection[] {
  const topic = value(form, "topic", "сабақ тақырыбы");
  const subject = value(form, "subject", "пән");
  const goal = value(form, "lessonGoal", `Оқушылар ${topic} тақырыбын меңгереді.`);
  const learningGoal = value(form, "goal", "Тақырыпқа қатысты білім мен дағдыны қалыптастыру.");
  const activities = [
    ["Сабақтың ашылуы", `Қонақтармен және оқушылармен амандасу. Оқу мақсаты: ${learningGoal}\n\nСабақ мақсаты: ${goal}`],
    ["Қызығушылықты ояту", `«Суреттен болжа» әдісі: ${topic} тақырыбына қатысты визуалды белгі ұсынып, жетекші сұрақтар арқылы болжам жасату.`],
    ["Мотивациялық бөлім", "«Бүгінгі білім қайда қажет?» қысқа талқылауы. Тақырыптың өмірмен байланысын нақты мысал арқылы ашу."],
    ["Интерактивті тапсырмалар", `${subject} пәнінен қысқа цифрлық не карточкалық тапсырма. Әр жауаптан кейін жедел кері байланыс.`],
    ["Топтық жұмыстар", `Топтар ${topic} тақырыбының бір бөлігін зерттеп, ортақ постер немесе шешім ұсынады. Рөлдер: зерттеуші, хатшы, баяндамашы.`],
    ["Жұптық жұмыстар", "«Ойлан — жұптас — бөліс»: оқу мақсаты бойынша тапсырманы орындап, жауаптарын дәлелмен салыстыру."],
    ["Жеке жұмыстар", `Жеке деңгейлік тапсырма: ${goal} мақсатына жетуді дәлелдейтін қысқа жауап немесе сызба құрастыру.`],
    ["Ойын элементтері", "«Білім бәйгесі»: кезекпен сұрақтарға жауап беру, дұрыс жауапқа ұпай беру. Қате жауап талқылауға мүмкіндік береді."],
    ["Бағалау", "Критерийлер: тақырыпты түсіну, білімді қолдану, дәлел келтіру және ынтымақтастық. Дескриптор арқылы қалыптастырушы бағалау."],
    ["Рефлексия", "«3–2–1»: үш жаңа ақпарат, екі қызықты тұс, бір сұрақ. Оқушы өз оқуына келесі қадам белгілейді."],
    ["Қорытынды", `Негізгі ойларды жинақтау, оқу мақсатына қайта оралу және үй тапсырмасын беру: ${topic} бойынша бір өмірлік мысал әзірлеу.`],
  ];
  return activities.map(([title, content]) => ({ title, content }));
}

function makePresentation(form: Record<string, string>): ProjectSection[] {
  const total = Math.min(20, Math.max(3, Number(form.slideCount) || 8));
  const topic = value(form, "topic", "Сабақ тақырыбы");
  const subject = value(form, "subject", "Пән");
  const grade = value(form, "grade", "сынып");
  const style = value(form, "style", "Заманауи минимализм");
  const goal = value(form, "goal", `Оқушылар ${topic} тақырыбының негізгі идеясын түсінеді және білімін қолданады.`);
  const outline = [
    ["Кіріспе", `Тақырып: ${topic}. Сабақтың бағыты мен негізгі сұрағы.`, "Тақырыпты бейнелейтін бір айқын фотосурет.", `Бүгінгі тақырыптың маңызын ашу.`],
    ["Оқу мақсаты", `Мақсат: ${goal}`, "Мақсатты бейнелейтін мақсат нысанасы немесе жол картасы.", "Оқушы күтілетін нәтижені біледі."],
    ["Негізгі ұғымдар", `${topic} тақырыбындағы 3–4 негізгі ұғымды қысқа анықтамамен көрсетіңіз.`, "Ұғымдарды байланыстыратын қарапайым инфографика.", "Жаңа сөздерді есте сақтау."],
    ["Тақырыпты зерттеу", `Негізгі құбылыс пен оның себептерін ${subject} пәні контексінде түсіндіріңіз.`, "Процесс диаграммасы немесе тақырыпқа сай иллюстрация.", "Негізгі байланыстарды анықтау."],
    ["Мысал және дәлел", `Тақырыпқа қатысты нақты мысал келтіріп, оның оқу мақсатымен байланысын негіздеңіз.`, "Нақты жағдайдың фотосы немесе шағын сызба.", "Теорияны мысалмен байланыстыру."],
    ["Практикалық тапсырма", `Жұппен орындаңыз: ${topic} бойынша шешім ұсынып, бір дәлелмен қорғаңыз.`, "Оқушылар бірлесіп жұмыс істеп жатқан көрініс.", "Білімді қолдану."],
    ["Бекіту сұрақтары", "1. Негізгі ой қандай?\n2. Қандай дәлел келтіре аласыз?\n3. Білімді қайда қолдануға болады?", "Сұрақ белгісі бейнеленген таза фон.", "Өзін-өзі тексеру."],
    ["Қорытынды", `Негізгі ой: ${topic}. Оқу мақсатына жетуді мысалмен тұжырымдаңыз.`, "Негізгі ойларды біріктіретін қорытынды иллюстрация.", "Бір сөйлеммен жеке қорытынды жазу."],
  ];
  return Array.from({ length: total }, (_, index) => {
    const [title, text, image, conclusion] = outline[index % outline.length];
    const slideTitle = index >= outline.length ? `${title} · ${Math.floor(index / outline.length) + 1}` : title;
    return { title: `Слайд ${index + 1}: ${slideTitle}`, content: `Пән / сынып: ${subject} · ${grade}\nСтиль: ${style}\n\nМәтіні:\n${text}\n\nСурет идеясы:\n${image}\n\nҚорытындысы:\n${conclusion}` };
  });
}

function makeTasks(form: Record<string, string>, isQuiz: boolean): ProjectSection[] {
  const count = Math.min(isQuiz ? 20 : 12, Math.max(isQuiz ? 3 : 1, Number(form.count) || (isQuiz ? 8 : 6)));
  const topic = value(form, "topic", "тақырып");
  const subject = value(form, "subject", "пән");
  const formats = isQuiz
    ? ["Тест сұрағы", "Дұрыс / бұрыс", "Тест сұрағы", "Ашық сұрақ"]
    : ["Тест", "Сәйкестендіру", "Бос орынды толтыру", "Дұрыс / бұрыс", "Ашық сұрақ", "Шығармашылық тапсырма"];
  return Array.from({ length: count }, (_, index) => {
    const format = formats[index % formats.length];
    const number = index + 1;
    let task: string;
    let answer: string;
    let explanation: string;
    if (format === "Сәйкестендіру") {
      task = `${topic} тақырыбы бойынша ұғымдарды олардың сипаттамаларымен сәйкестендіріңіз: A) негізгі ұғым; B) үдеріс; C) нәтиже. 1) үдерістің қорытындысы; 2) тақырыптың басты түсінігі; 3) өзгеріс барысы.`;
      answer = "A–2, B–3, C–1";
      explanation = "Алдымен әр ұғымның анықтамасын салыстырып, мағынасы бойынша жұптастырыңыз.";
    } else if (format === "Бос орынды толтыру") {
      task = `Сөйлемді толықтырыңыз: «${topic} тақырыбын түсіндіруде ең маңызды тірек сөз — ______».`;
      answer = `${topic} оқу материалындағы негізгі ұғым`;
      explanation = "Жауап тақырыптың негізгі мазмұнын білдіретін тірек ұғым болуы керек.";
    } else if (format === "Дұрыс / бұрыс") {
      task = `Тұжырымды бағалаңыз: «${topic} бойынша қорытынды жасау үшін нақты дерек пен дәлел қажет».`;
      answer = "Дұрыс";
      explanation = "Дәлел қорытындының негізділігін тексеруге мүмкіндік береді.";
    } else if (format === "Ашық сұрақ") {
      task = `${topic} тақырыбындағы негізгі идеяны ${subject} пәнінен бір мысалмен түсіндіріңіз.`;
      answer = `Негізгі идея дұрыс аталып, оған сәйкес мысал мен түсіндірме келтіріледі.`;
      explanation = "Оқушының жауабын тақырыпқа сәйкестігі, дәлелі және мысалы бойынша бағалаңыз.";
    } else if (format === "Шығармашылық тапсырма") {
      task = `${topic} туралы білімді қолданатын шағын постер, сызба немесе 3 сөйлемдік оқиға құрастырыңыз.`;
      answer = "Жұмыс тақырыпты дәл бейнелеп, кемінде екі негізгі ұғымды қамтиды.";
      explanation = "Тақырыпқа сәйкестік, шығармашылық шешім және ұғымдарды дұрыс қолдану бағаланады.";
    } else {
      task = `${topic} туралы негізгі тұжырымды таңдаңыз:\nA) Нақты мысал мен дәлел тақырыпты түсінуге көмектеседі.\nB) Тақырыпты зерттеуде дәлел қажет емес.\nC) Қорытынды дерекке сүйенбеуі керек.`;
      answer = "A";
      explanation = "Негізгі тұжырымды мысал мен дәлел арқылы негіздеу оқу материалын саналы түсінуге көмектеседі.";
    }
    return { title: `${number}. ${format}`, content: `Тапсырма:\n${task}\n\nДұрыс жауап / бағалау үлгісі:\n${answer}\n\nТүсіндірме:\n${explanation}\n\nДеңгейі: ${value(form, "difficulty", "Орташа")}` };
  });
}

export function generateSections(route: string, form: Record<string, string>): ProjectSection[] {
  if (route === "planner") return makePlanner(form);
  if (route === "open-lesson") return makeOpenLesson(form);
  if (route === "presentation") return makePresentation(form);
  return makeTasks(form, route === "quiz");
}
