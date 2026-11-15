import {
  BookOpen,
  GraduationCap,
  Presentation,
  ClipboardList,
  ListChecks,
  MessageSquareText,
  ImagePlus,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface QuickAction {
  id: number;
  title: string;
  description: string;
  icon: LucideIcon;
  color: string;
  bg: string;
  href: string;
}

export const quickActions: QuickAction[] = [
  {
    id: 1,
    title: "Сабақ жоспарын жасау",
    description: "AI көмегімен сабақ жоспарын құрастырыңыз",
    icon: BookOpen,
    color: "text-purple-600",
    bg: "bg-purple-50",
    href: "/planner",
  },
  {
    id: 2,
    title: "Презентация жасау",
    description: "Әдемі презентацияны бірнеше минутта жасаңыз",
    icon: Presentation,
    color: "text-blue-600",
    bg: "bg-blue-50",
    href: "/presentation",
  },
  {
    id: 3,
    title: "Материалдан сұрақ құрастыру",
    description: "Оқу материалынан дерекке негізделген сұрақ жасаңыз",
    icon: ClipboardList,
    color: "text-emerald-600",
    bg: "bg-emerald-50",
    href: "/questions",
  },
  {
    id: 4,
    title: "Тапсырма құрастыру",
    description: "Әртүрлі форматтағы тапсырмаларды дайындаңыз",
    icon: ListChecks,
    color: "text-orange-600",
    bg: "bg-orange-50",
    href: "/tasks",
  },
  {
    id: 6,
    title: "AI көмекшімен сөйлесу",
    description: "Сабақ дайындау туралы сұрақ қойып, контексті бір диалогта сақтаңыз",
    icon: MessageSquareText,
    color: "text-purple-600",
    bg: "bg-purple-50",
    href: "/ai-chat",
  },
  {
    id: 7,
    title: "Оқу суретін жасау",
    description: "OPEN LESSON AI арқылы сабаққа арналған көрнекілік жасаңыз",
    icon: ImagePlus,
    color: "text-emerald-700",
    bg: "bg-emerald-50",
    href: "/image-generator",
  },
  {
    id: 5,
    title: "Ашық сабақ жасау",
    description: "Интерактивті сабақ жоспарын құрастырыңыз",
    icon: GraduationCap,
    color: "text-pink-600",
    bg: "bg-pink-50",
    href: "/open-lesson",
  },
];