"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Project } from "@/lib/projects";
import {
  lessonPlanDocumentSchema,
  openLessonDocumentSchema,
  quizDocumentSchema,
} from "@/lib/education";

const PROJECTS_KEY = "open-lesson-ai:projects";
const THEME_KEY = "open-lesson-ai:theme";
const PROFILE_KEY = "open-lesson-ai:teacher";

interface AppContextValue {
  projects: Project[];
  hydrated: boolean;
  theme: "light" | "dark";
  teacherName: string;
  addProject: (project: Omit<Project, "id" | "createdAt">) => Project;
  updateProject: (id: string, updates: Partial<Pick<Project, "title" | "subject" | "form" | "sections" | "document">>) => boolean;
  deleteProject: (id: string) => boolean;
  setTheme: (theme: "light" | "dark") => void;
  setTeacherName: (name: string) => void;
  notify: (message: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [theme, setThemeState] = useState<"light" | "dark">("light");
  const [teacherName, setTeacherNameState] = useState("Мұғалім");
  const [notice, setNotice] = useState("");

  const notify = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3200);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      try {
        const savedProjects = localStorage.getItem(PROJECTS_KEY);
        if (savedProjects) {
          const parsed: unknown = JSON.parse(savedProjects);
          if (Array.isArray(parsed) && parsed.every(isProject)) setProjects(parsed);
          else if (Array.isArray(parsed)) throw new Error("Сақталған жобалардың пішімі жарамсыз.");
        }
        const savedTheme = localStorage.getItem(THEME_KEY);
        if (savedTheme === "light" || savedTheme === "dark") setThemeState(savedTheme);
        setTeacherNameState(localStorage.getItem(PROFILE_KEY) || "Мұғалім");
      } catch {
        notify("Сақталған деректерді оқу мүмкін болмады. Браузер жадын тексеріңіз.");
      } finally {
        if (active) setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, [notify]);

  const commitProjects = useCallback((next: Project[]) => {
    try {
      localStorage.setItem(PROJECTS_KEY, JSON.stringify(next));
      setProjects(next);
      return true;
    } catch {
      notify("Жобаларды сақтау мүмкін болмады. Браузер жадында орын жеткіліксіз.");
      return false;
    }
  }, [notify]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const addProject = useCallback((project: Omit<Project, "id" | "createdAt">) => {
    if (!hydrated) throw new Error("Сақталған жобалар әлі жүктеліп жатыр.");
    const saved: Project = { ...project, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    if (commitProjects([saved, ...projects])) return saved;
    throw new Error("Жоба сақталмады.");
  }, [commitProjects, hydrated, projects]);

  const updateProject = useCallback(
    (id: string, updates: Partial<Pick<Project, "title" | "subject" | "form" | "sections" | "document">>) => {
      const next = projects.map((project) => (project.id === id ? { ...project, ...updates } : project));
      return commitProjects(next);
    },
    [projects, commitProjects],
  );

  const deleteProject = useCallback((id: string) => {
    return commitProjects(projects.filter((project) => project.id !== id));
  }, [projects, commitProjects]);

  const setTheme = useCallback((value: "light" | "dark") => {
    try {
      localStorage.setItem(THEME_KEY, value);
      setThemeState(value);
    } catch {
      notify("Тақырып параметрін сақтау мүмкін болмады.");
    }
  }, [notify]);
  const setTeacherName = useCallback((name: string) => {
    try {
      localStorage.setItem(PROFILE_KEY, name);
      setTeacherNameState(name);
    } catch {
      notify("Профильді сақтау мүмкін болмады.");
    }
  }, [notify]);

  const value = useMemo(
    () => ({
      projects,
      hydrated,
      theme,
      teacherName,
      addProject,
      updateProject,
      deleteProject,
      setTheme,
      setTeacherName,
      notify,
    }),
    [projects, hydrated, theme, teacherName, addProject, updateProject, deleteProject, setTheme, setTeacherName, notify],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {notice && (
        <div role="status" className="fixed bottom-5 right-5 z-[100] max-w-sm rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl">
          {notice}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}

function isProject(value: unknown): value is Project {
  if (!value || typeof value !== "object") return false;
  const project = value as Partial<Project>;
  return typeof project.id === "string" &&
    typeof project.title === "string" &&
    typeof project.subject === "string" &&
    typeof project.createdAt === "string" &&
    ["ҚМЖ", "Ашық сабақ", "Презентация", "Тапсырма", "Тест", "Сұрақтар"].includes(project.type || "") &&
    !!project.form &&
    typeof project.form === "object" &&
    Object.values(project.form).every((field) => typeof field === "string") &&
    Array.isArray(project.sections) &&
    project.sections.every((section) =>
      !!section &&
      typeof section.title === "string" &&
      typeof section.content === "string",
    ) &&
    (project.document === undefined ||
      lessonPlanDocumentSchema.safeParse(project.document).success ||
      openLessonDocumentSchema.safeParse(project.document).success ||
      quizDocumentSchema.safeParse(project.document).success);
}
