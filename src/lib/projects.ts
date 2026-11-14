import type {
  LessonPlanDocument,
  OpenLessonDocument,
  QuizDocument,
} from "@/lib/education";

export type ProjectType =
  | "ҚМЖ"
  | "Ашық сабақ"
  | "Презентация"
  | "Тапсырма"
  | "Тест"
  | "Сұрақтар";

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
  form: Record<string, string>;
  sections: ProjectSection[];
  document?: LessonPlanDocument | OpenLessonDocument | QuizDocument;
}

export const projectRoutes: Record<ProjectType, string> = {
  ҚМЖ: "/planner",
  "Ашық сабақ": "/open-lesson",
  Презентация: "/presentation",
  Тапсырма: "/tasks",
  Тест: "/quiz",
  Сұрақтар: "/questions",
};

export function projectPlainText(project: Pick<Project, "title" | "sections">) {
  return `${project.title}\n\n${project.sections
    .map((section) => `${section.title}\n${section.content}`)
    .join("\n\n")}`;
}
