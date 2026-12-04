import type {
  LessonPlanDocument,
  OpenLessonDocument,
  QuizDocument,
} from "@/lib/education";
import type { GameDocument } from "@/lib/games";

export type ProjectType =
  | "ҚМЖ"
  | "Ашық сабақ"
  | "Презентация"
  | "Тапсырма"
  | "Тест"
  | "Сұрақтар"
  | "Ойын";

export interface ProjectSection {
  title: string;
  content: string;
}

export interface Project {
  id: string;
  title: string;
  subject: string;
  type: ProjectType;
  createdAt: string;
  updatedAt?: string;
  form: Record<string, string>;
  sections: ProjectSection[];
  document?: LessonPlanDocument | OpenLessonDocument | QuizDocument | GameDocument;
}

export const projectRoutes: Record<ProjectType, string> = {
  ҚМЖ: "/planner",
  "Ашық сабақ": "/open-lesson",
  Презентация: "/presentation",
  Тапсырма: "/tasks",
  Тест: "/quiz",
  Сұрақтар: "/questions",
  Ойын: "/games/create",
};

export function projectPlainText(project: Pick<Project, "title" | "sections">) {
  return `${project.title}\n\n${project.sections
    .map((section) => `${section.title}\n${section.content}`)
    .join("\n\n")}`;
}
