import { BookOpen, GraduationCap, Presentation, ListChecks, CircleHelp, MessageSquareText, ImagePlus, PanelsTopLeft, Gamepad2 } from "lucide-react";
export const tools = [
  { href: "/planner", icon: BookOpen, title: { kk: "Қысқа мерзімді жоспар", ru: "Краткосрочный план" }, description: { kk: "Сабақ кезеңдері, мақсаттар және бағалау.", ru: "Этапы урока, цели и оценивание." }, tag: "ҚМЖ" },
  { href: "/open-lesson", icon: GraduationCap, title: { kk: "Ашық сабақ", ru: "Открытый урок" }, description: { kk: "Интерактивті сабақтың толық құрылымы.", ru: "Полная структура интерактивного занятия." }, tag: "01" },
  { href: "/presentation", icon: Presentation, title: { kk: "Презентация", ru: "Презентация" }, description: { kk: "Тақырыптан өңделетін PowerPoint файлына.", ru: "От темы до редактируемого PowerPoint." }, tag: "PPTX" },
  { href: "/tasks", icon: ListChecks, title: { kk: "Оқу тапсырмалары", ru: "Учебные задания" }, description: { kk: "Нұсқаулық, жауаптар және дескрипторлар.", ru: "Инструкции, ответы и дескрипторы." }, tag: "02" },
  { href: "/questions", icon: CircleHelp, title: { kk: "Сұрақтар мен викторина", ru: "Вопросы и викторина" }, description: { kk: "Материалға негізделген сұрақтар, QR арқылы қатысу.", ru: "Вопросы по материалу и участие по QR-коду." }, tag: "LIVE" },
  { href: "/ai-chat", icon: MessageSquareText, title: { kk: "AI көмекші", ru: "AI-помощник" }, description: { kk: "Түсіндіру, идеялар және кері байланыс.", ru: "Объяснения, идеи и обратная связь." }, tag: "AI" },
  { href: "/image-generator", icon: ImagePlus, title: { kk: "Оқу суреттері", ru: "Учебные изображения" }, description: { kk: "Провайдер қолдауы қосылғанда қолжетімді.", ru: "Доступно при включённой поддержке провайдера." }, tag: "AI" },
  { href: "/workspace", icon: PanelsTopLeft, title: { kk: "Менің материалдарым", ru: "Мои материалы" }, description: { kk: "Сақталған құжаттарға қайта оралыңыз.", ru: "Вернитесь к сохранённым документам." }, tag: "DOCS" },
  { href: "/games", icon: Gamepad2, title: { kk: "Ойындар және Арена", ru: "Игры и Арена" }, description: { kk: "Дайын ойындар, өз тапсырмаларыңыз және командалық жарыс.", ru: "Готовые игры, свои задания и командное соревнование." }, tag: "PLAY" },
] as const;
