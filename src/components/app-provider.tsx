"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import type { Project } from "@/lib/projects";
import {
  lessonPlanDocumentSchema,
  openLessonDocumentSchema,
  quizDocumentSchema,
} from "@/lib/education";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { Locale } from "@/lib/i18n";
import { gameDocumentSchema } from "@/lib/games";

const PROJECTS_KEY = "open-lesson-ai:projects";
const THEME_KEY = "open-lesson-ai:theme";
const PROFILE_KEY = "open-lesson-ai:teacher";
const LOCALE_KEY = "open-lesson-ai:locale";
const localeStorageKey = (userId: string | null) => `${LOCALE_KEY}:${userId || "guest"}`;

interface AppContextValue {
  projects: Project[];
  hydrated: boolean;
  theme: "light" | "dark";
  locale: Locale;
  teacherName: string;
  addProject: (project: Omit<Project, "id" | "createdAt">) => Promise<Project>;
  updateProject: (id: string, updates: Partial<Pick<Project, "title" | "subject" | "form" | "sections" | "document">>, expectedUpdatedAt?: string) => Promise<Project>;
  deleteProject: (id: string) => Promise<boolean>;
  setTheme: (theme: "light" | "dark") => void;
  setLocale: (locale: Locale) => void;
  setTeacherName: (name: string) => void;
  notify: (message: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublicRoute = pathname === "/" || pathname === "/support-project" ||
    pathname === "/login" || pathname === "/register" ||
    pathname === "/forgot-password" || pathname === "/reset-password" ||
    pathname === "/auth/callback" || pathname.startsWith("/join/") || pathname === "/games" || pathname.startsWith("/games/");
  const [projects, setProjects] = useState<Project[]>([]);
  const projectsRef = useRef<Project[]>([]);
  const currentScope = useRef<string | null>(null);
  const mutationPending = useRef(false);
  const [hydrated, setHydrated] = useState(false);
  const [scopeId, setScopeId] = useState<string | null>(null);
  const [theme, setThemeState] = useState<"light" | "dark">("light");
  const [locale, setLocaleState] = useState<Locale>("kk");
  const [teacherName, setTeacherNameState] = useState("Мұғалім");
  const [notice, setNotice] = useState("");

  const notify = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3200);
  }, []);

  useEffect(() => {
    let active = true;
    let activeScope: string | null | undefined;

    async function loadUserData(userId: string | null) {
      if (!active || activeScope === userId) return;
      activeScope = userId;
      const savedUserLocale = userId ? localStorage.getItem(localeStorageKey(userId)) : null;
      const savedGuestLocale = localStorage.getItem(localeStorageKey(null));
      const savedLocale = savedUserLocale || savedGuestLocale;
      if (savedLocale === "kk" || savedLocale === "ru") setLocaleState(savedLocale);
      setHydrated(false);
      setScopeId(userId);
      currentScope.current = userId;
      projectsRef.current = [];
      setProjects([]);
      setThemeState("light");
      setTeacherNameState("Мұғалім");
      try {
        const scope = userId || "guest";
        const savedProjects = localStorage.getItem(`${PROJECTS_KEY}:${scope}`);
        if (savedProjects) {
          const parsed: unknown = JSON.parse(savedProjects);
          if (Array.isArray(parsed) && parsed.every(isProject)) { projectsRef.current = parsed; setProjects(parsed); }
          else if (Array.isArray(parsed)) throw new Error("Сақталған жобалардың пішімі жарамсыз.");
        }
        const savedTheme = localStorage.getItem(`${THEME_KEY}:${scope}`);
        if (savedTheme === "light" || savedTheme === "dark") setThemeState(savedTheme);
        setTeacherNameState(localStorage.getItem(`${PROFILE_KEY}:${scope}`) || "Мұғалім");
      } catch {
        notify("Сақталған деректерді оқу мүмкін болмады. Браузер жадын тексеріңіз.");
      } finally {
        if (active) setHydrated(true);
      }

      if (userId) {
        try {
          const response = await fetch("/api/account", { cache: "no-store" });
          const result: unknown = await response.json();
          if (!response.ok || !isLocaleResponse(result)) {
            throw new Error(readApiError(result, "Профиль тілін синхрондау мүмкін болмады."));
          }
          if (active && activeScope === userId) {
            const preferredLocale = savedUserLocale === "kk" || savedUserLocale === "ru"
              ? result.profile.locale
              : savedGuestLocale === "kk" || savedGuestLocale === "ru"
                ? savedGuestLocale
                : result.profile.locale;
            setLocaleState(preferredLocale);
            if (result.profile.theme === "light" || result.profile.theme === "dark") {
              setThemeState(result.profile.theme);
              localStorage.setItem(`${THEME_KEY}:${userId}`, result.profile.theme);
            }
            if (typeof result.profile.full_name === "string" && result.profile.full_name.trim()) {
              setTeacherNameState(result.profile.full_name);
              localStorage.setItem(`${PROFILE_KEY}:${userId}`, result.profile.full_name);
            }
            localStorage.setItem(localeStorageKey(userId), preferredLocale);
            if (!savedUserLocale && savedGuestLocale) {
              localStorage.removeItem(localeStorageKey(null));
              if (preferredLocale !== result.profile.locale) {
                const update = await fetch("/api/account", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ locale: preferredLocale }),
                });
                if (!update.ok) {
                  const updateResult: unknown = await update.json();
                  notify(readApiError(updateResult, "Тіл профилге сақталмады."));
                }
              }
            }
          }
        } catch (error) {
          if (active && activeScope === userId) {
            notify(error instanceof Error ? error.message : "Профиль тілін синхрондау мүмкін болмады.");
          }
        }
        try {
          const response = await fetch("/api/workspace/documents", { cache: "no-store" });
          const result: unknown = await response.json();
          if (!response.ok) throw new Error(readApiError(result, "Supabase құжаттарын синхрондау мүмкін болмады."));
          const remoteProjects = parseRemoteProjects(result);
          if (!active || activeScope !== userId) return;
          setProjects((current) => {
            const merged = new Map(current.map((project) => [project.id, project]));
            for (const project of remoteProjects) merged.set(project.id, project);
            const next = [...merged.values()].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
            projectsRef.current = next;
            try {
              localStorage.setItem(`${PROJECTS_KEY}:${userId}`, JSON.stringify(next));
            } catch {
              notify("Жергілікті көшірмені сақтау мүмкін болмады.");
            }
            return next;
          });
        } catch (error) {
          if (active && activeScope === userId) {
            notify(error instanceof Error ? error.message : "Supabase құжаттарын синхрондау мүмкін болмады.");
          }
        }
      }
    }

    if (isPublicRoute) {
      void loadUserData(null);
      return () => { active = false; };
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      void loadUserData(null);
      return () => { active = false; };
    }

    void supabase.auth.getUser().then(({ data, error }) => {
      if (error) notify("Аккаунтты тексеру мүмкін болмады.");
      void loadUserData(data.user?.id || null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      void loadUserData(session?.user.id || null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [isPublicRoute, notify]);

  const commitProjects = useCallback((next: Project[]) => {
    projectsRef.current = next;
    setProjects(next);
    try {
      localStorage.setItem(`${PROJECTS_KEY}:${scopeId || "guest"}`, JSON.stringify(next));
    } catch {
      notify("Құжат серверде сақталды. Браузердегі көшірмеге орын жеткіліксіз.");
    }
    return true;
  }, [notify, scopeId]);

  const syncRemoteProject = useCallback(async (project: Project) => {
    if (!scopeId) throw new Error("Құжатты сақтау үшін аккаунтқа кіріңіз.");
      const response = await fetch("/api/workspace/documents", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(project),
      });
      if (!response.ok) {
        const result: unknown = await response.json();
        throw new Error(readApiError(result, "Құжат Supabase-та сақталмады."));
      }
      const result: unknown = await response.json();
      if (!result || typeof result !== "object" || !("document" in result) || !result.document || typeof result.document !== "object" || !("updated_at" in result.document) || typeof result.document.updated_at !== "string") throw new Error("Сервер сақтау нұсқасын қайтармады.");
      return {...project, updatedAt: result.document.updated_at};
  }, [scopeId]);

  const deleteRemoteProject = useCallback(async (id: string) => {
    if (!scopeId) throw new Error("Құжатты жою үшін аккаунтқа кіріңіз.");
      const response = await fetch("/api/workspace/documents", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok && response.status !== 404) {
        const result: unknown = await response.json();
        throw new Error(readApiError(result, "Құжат Supabase-тан жойылмады."));
      }
  }, [scopeId]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale === "ru" ? "ru" : "kk";
  }, [locale]);

  const addProject = useCallback(async (project: Omit<Project, "id" | "createdAt">) => {
    if (!hydrated) throw new Error("Сақталған жобалар әлі жүктеліп жатыр.");
    if (mutationPending.current) throw new Error("Алдыңғы сақтау аяқталғанша күтіңіз.");
    mutationPending.current = true;
    const saved: Project = { ...project, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    try {
      const confirmed = await syncRemoteProject(saved);
      if (currentScope.current === scopeId) commitProjects([confirmed, ...projectsRef.current]);
      return confirmed;
    } finally { mutationPending.current = false; }
  }, [commitProjects, hydrated, scopeId, syncRemoteProject]);

  const updateProject = useCallback(
    async (id: string, updates: Partial<Pick<Project, "title" | "subject" | "form" | "sections" | "document">>, expectedUpdatedAt?: string) => {
      if (mutationPending.current) throw new Error("Алдыңғы сақтау аяқталғанша күтіңіз.");
      const original = projectsRef.current.find(project=>project.id===id);
      if (!original) throw new Error("Жоба табылмады.");
      mutationPending.current = true;
      try {
        const updated = {...original, ...updates, updatedAt: expectedUpdatedAt};
        const confirmed = await syncRemoteProject(updated);
        if (currentScope.current === scopeId) commitProjects(projectsRef.current.map(project=>project.id===id?confirmed:project));
        return confirmed;
      } finally { mutationPending.current = false; }
    },
    [scopeId, commitProjects, syncRemoteProject],
  );

  const deleteProject = useCallback(async (id: string) => {
    if (mutationPending.current) throw new Error("Алдыңғы әрекет аяқталғанша күтіңіз.");
    mutationPending.current = true;
    try {
      await deleteRemoteProject(id);
      if (currentScope.current === scopeId) commitProjects(projectsRef.current.filter(project=>project.id!==id));
      return true;
    } finally { mutationPending.current = false; }
  }, [scopeId, commitProjects, deleteRemoteProject]);

  const setTheme = useCallback((value: "light" | "dark") => {
    try {
      localStorage.setItem(`${THEME_KEY}:${scopeId || "guest"}`, value);
      setThemeState(value);
    } catch {
      notify("Тақырып параметрін сақтау мүмкін болмады.");
    }
  }, [notify, scopeId]);
  const setLocale = useCallback((value: Locale) => {
    try {
      localStorage.setItem(localeStorageKey(scopeId), value);
      setLocaleState(value);
    } catch {
      notify("Тіл параметрін сақтау мүмкін болмады.");
      return;
    }
    if (scopeId) {
      void fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: value }),
      }).then(async (response) => {
        if (response.ok) return;
        const result: unknown = await response.json();
        notify(readApiError(result, "Тіл параметрін профильге сақтау мүмкін болмады."));
      }).catch(() => {
        notify("Тіл құрылғыда сақталды, бірақ профильмен синхрондалмады.");
      });
    }
  }, [notify, scopeId]);
  const setTeacherName = useCallback((name: string) => {
    try {
      localStorage.setItem(`${PROFILE_KEY}:${scopeId || "guest"}`, name);
      setTeacherNameState(name);
    } catch {
      notify("Профильді сақтау мүмкін болмады.");
    }
  }, [notify, scopeId]);

  const value = useMemo(
    () => ({
      projects,
      hydrated,
      theme,
      locale,
      teacherName,
      addProject,
      updateProject,
      deleteProject,
      setTheme,
      setLocale,
      setTeacherName,
      notify,
    }),
    [projects, hydrated, theme, locale, teacherName, addProject, updateProject, deleteProject, setTheme, setLocale, setTeacherName, notify],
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
    (project.updatedAt === undefined || typeof project.updatedAt === "string") &&
    ["ҚМЖ", "Ашық сабақ", "Презентация", "Тапсырма", "Тест", "Сұрақтар", "Ойын"].includes(project.type || "") &&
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
      quizDocumentSchema.safeParse(project.document).success ||
      gameDocumentSchema.safeParse(project.document).success);
}

function readApiError(value: unknown, fallback: string) {
  return value && typeof value === "object" && "error" in value && typeof value.error === "string"
    ? value.error
    : fallback;
}

function isLocaleResponse(value: unknown): value is { profile: { locale: Locale; theme?: unknown; full_name?: unknown } } {
  if (!value || typeof value !== "object" || !("profile" in value) || !value.profile || typeof value.profile !== "object") return false;
  return "locale" in value.profile && (value.profile.locale === "kk" || value.profile.locale === "ru");
}

function parseRemoteProjects(value: unknown) {
  if (!value || typeof value !== "object" || !("documents" in value) || !Array.isArray(value.documents)) {
    throw new Error("Supabase құжаттары жарамсыз форматта қайтарылды.");
  }
  const projects: Project[] = [];
  for (const row of value.documents) {
    if (!row || typeof row !== "object" || !("content" in row) || !row.content || typeof row.content !== "object") continue;
    const content = row.content;
    const candidate: unknown = {
      id: "id" in row ? row.id : undefined,
      title: "title" in row ? row.title : undefined,
      subject: "subject" in row ? row.subject : undefined,
      type: "document_type" in row ? row.document_type : undefined,
      createdAt: "created_at" in row ? row.created_at : undefined,
      updatedAt: "updated_at" in row ? row.updated_at : undefined,
      form: "form" in content ? content.form : undefined,
      sections: "sections" in content ? content.sections : undefined,
      document: "document" in content && content.document !== null ? content.document : undefined,
    };
    if (isProject(candidate)) projects.push(candidate);
  }
  return projects;
}
