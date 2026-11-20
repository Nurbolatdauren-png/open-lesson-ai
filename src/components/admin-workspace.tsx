"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  Bot,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Database,
  Gauge,
  LoaderCircle,
  MessageSquareText,
  Search,
  Settings,
  Shield,
  Users,
} from "lucide-react";
import { useApp } from "@/components/app-provider";
import { BRAND_NAME } from "@/config/brand";

type AdminTab = "overview" | "users" | "support" | "ai" | "system" | "settings";
type Analytics = {
  total_users: number;
  teacher_count: number;
  active_users: number;
  ai_requests: number;
  document_count: number;
  lesson_plan_count: number;
  daily: Array<{ date: string; users: number; requests: number; documents: number }>;
  recent_errors: Array<{ operation: string; model: string; created_at: string }>;
  admin_actions: Array<{ action: string; created_at: string; actor_id: string | null; target_user_id: string | null }>;
};
type AdminUser = {
  id: string;
  email: string;
  fullName: string;
  role: "super_admin" | "admin" | "teacher";
  registeredAt: string;
  lastActivityAt: string | null;
  emailConfirmed: boolean;
  blocked: boolean;
};
type SupportConversation = {
  id: string;
  user_id: string;
  subject: string;
  status: "open" | "closed";
  updated_at: string;
  user_name: string;
  unread_count: number;
  latest_message: { body: string; created_at: string } | null;
};
type SupportMessage = { id: string; sender_id: string; body: string; read_at: string | null; created_at: string };
type SettingsValue = { siteName: string; platformInfo: string };

const tabs: Array<{ id: AdminTab; title: string; icon: typeof Gauge }> = [
  { id: "overview", title: "Басқару тақтасы", icon: Gauge },
  { id: "users", title: "Пайдаланушылар", icon: Users },
  { id: "support", title: "Қолдау сұраулары", icon: MessageSquareText },
  { id: "ai", title: "AI басқару", icon: Bot },
  { id: "system", title: "Жүйе", icon: Database },
  { id: "settings", title: "Платформа баптауы", icon: Settings },
];

function isAnalytics(value: unknown): value is Analytics {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.total_users === "number" &&
    typeof record.teacher_count === "number" &&
    typeof record.active_users === "number" &&
    typeof record.ai_requests === "number" &&
    typeof record.document_count === "number" &&
    typeof record.lesson_plan_count === "number" &&
    Array.isArray(record.daily) && Array.isArray(record.recent_errors) && Array.isArray(record.admin_actions);
}
function isAdminUsers(value: unknown): value is { users: AdminUser[]; page: number; hasMore: boolean; actorRole: "admin" | "super_admin" } {
  return !!value && typeof value === "object" && "users" in value && Array.isArray(value.users) &&
    "page" in value && typeof value.page === "number" && "hasMore" in value && typeof value.hasMore === "boolean" &&
    "actorRole" in value && (value.actorRole === "admin" || value.actorRole === "super_admin");
}
function isSupportList(value: unknown): value is { conversations: SupportConversation[] } {
  return !!value && typeof value === "object" && "conversations" in value && Array.isArray(value.conversations);
}
function errorText(value: unknown, fallback: string) {
  return value && typeof value === "object" && "error" in value && typeof value.error === "string" ? value.error : fallback;
}
function formatDate(value: string | null) {
  if (!value) return "Белгісіз";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Белгісіз" : date.toLocaleString("kk-KZ");
}

function AdminContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify } = useApp();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [days, setDays] = useState<7 | 30>(7);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; provider: string; model: string | null; imageConfigured: boolean } | null>(null);
  const [supabaseStatus, setSupabaseStatus] = useState("Тексерілмеген");
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [userQuery, setUserQuery] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [hasMoreUsers, setHasMoreUsers] = useState(false);
  const [actorRole, setActorRole] = useState<"admin" | "super_admin">("admin");
  const [support, setSupport] = useState<SupportConversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([]);
  const [reply, setReply] = useState("");
  const [settings, setSettings] = useState<SettingsValue>({ siteName: BRAND_NAME, platformInfo: "" });
  const [connectionMessage, setConnectionMessage] = useState("");
  const [busyAction, setBusyAction] = useState("");

  const loadOverview = useCallback(async (period: 7 | 30) => {
    setLoading(true);
    setApiError("");
    try {
      const response = await fetch(`/api/admin/overview?days=${period}`, { cache: "no-store" });
      const result: unknown = await response.json();
      if (!response.ok || !result || typeof result !== "object" || !("analytics" in result) || !isAnalytics(result.analytics)) {
        throw new Error(errorText(result, "Статистиканы жүктеу мүмкін болмады."));
      }
      setAnalytics(result.analytics);
      if ("ai" in result && result.ai && typeof result.ai === "object") {
        const ai = result.ai;
        if ("configured" in ai && typeof ai.configured === "boolean" && "provider" in ai && typeof ai.provider === "string" &&
          "model" in ai && (typeof ai.model === "string" || ai.model === null) && "imageConfigured" in ai && typeof ai.imageConfigured === "boolean") {
          setAiStatus({ configured: ai.configured, provider: ai.provider, model: ai.model, imageConfigured: ai.imageConfigured });
        }
      }
      if ("supabaseStatus" in result && result.supabaseStatus === "connected") setSupabaseStatus("Қосылған");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Статистиканы жүктеу мүмкін болмады.";
      setApiError(message);
      setSupabaseStatus("Қате");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadUsers = useCallback(async (query: string, page: number) => {
    setLoading(true);
    setApiError("");
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (query.trim()) params.set("q", query.trim());
      const response = await fetch(`/api/admin/users?${params}`, { cache: "no-store" });
      const result: unknown = await response.json();
      if (!response.ok || !isAdminUsers(result)) throw new Error(errorText(result, "Пайдаланушыларды жүктеу мүмкін болмады."));
      setUsers(result.users);
      setHasMoreUsers(result.hasMore);
      setActorRole(result.actorRole);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Пайдаланушыларды жүктеу мүмкін болмады.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSupport = useCallback(async () => {
    setLoading(true);
    setApiError("");
    try {
      const response = await fetch("/api/support/conversations", { cache: "no-store" });
      const result: unknown = await response.json();
      if (!response.ok || !isSupportList(result)) throw new Error(errorText(result, "Қолдау сұрауларын жүктеу мүмкін болмады."));
      setSupport(result.conversations);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Қолдау сұрауларын жүктеу мүмкін болмады.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSupportMessages = useCallback(async (id: string) => {
    const response = await fetch(`/api/support/conversations/${encodeURIComponent(id)}`, { cache: "no-store" });
    const result: unknown = await response.json();
    if (!response.ok || !result || typeof result !== "object" || !("messages" in result) || !Array.isArray(result.messages)) {
      throw new Error(errorText(result, "Хабарламаларды жүктеу мүмкін болмады."));
    }
    setSupportMessages(result.messages as SupportMessage[]);
  }, []);

  const loadSettings = useCallback(async () => {
    const response = await fetch("/api/admin/settings", { cache: "no-store" });
    const result: unknown = await response.json();
    if (!response.ok || !result || typeof result !== "object" || !("settings" in result) || !result.settings || typeof result.settings !== "object") {
      throw new Error(errorText(result, "Платформа баптауларын жүктеу мүмкін болмады."));
    }
    const value = result.settings;
    if ("siteName" in value && typeof value.siteName === "string" && "platformInfo" in value && typeof value.platformInfo === "string") {
      setSettings({ siteName: value.siteName, platformInfo: value.platformInfo });
    }
    if ("role" in result && (result.role === "admin" || result.role === "super_admin")) setActorRole(result.role);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const requested = searchParams.get("tab");
      const allowed: AdminTab[] = ["overview", "users", "support", "ai", "system", "settings"];
      const initial = allowed.includes(requested as AdminTab) ? requested as AdminTab : "overview";
      setTab(initial);
      const conversation = searchParams.get("conversation");
      if (conversation) setSelectedConversation(conversation);
      void loadOverview(7);
      if (initial === "users") void loadUsers("", 1);
      if (initial === "support") void loadSupport();
      if (initial === "settings") void loadSettings().catch((error: unknown) => notify(error instanceof Error ? error.message : "Баптаулар жүктелмеді."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [searchParams, loadOverview, loadUsers, loadSupport, loadSettings, notify]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (tab === "overview" || tab === "system") void loadOverview(days);
      if (tab === "users") void loadUsers(userQuery, userPage);
      if (tab === "support") void loadSupport();
      if (tab === "settings") void loadSettings().catch((error: unknown) => setApiError(error instanceof Error ? error.message : "Баптаулар жүктелмеді."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [tab, days, userQuery, userPage, loadOverview, loadUsers, loadSupport, loadSettings]);

  useEffect(() => {
    if (!selectedConversation || tab !== "support") return;
    const timer = window.setTimeout(() => {
      void loadSupportMessages(selectedConversation).catch((error: unknown) => notify(error instanceof Error ? error.message : "Хабарламалар жүктелмеді."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [selectedConversation, tab, loadSupportMessages, notify]);

  const selectedSupport = useMemo(() => support.find((item) => item.id === selectedConversation) || null, [support, selectedConversation]);

  function chooseTab(next: AdminTab) {
    setTab(next);
    router.replace(`/admin?tab=${next}`);
  }

  async function mutateUser(user: AdminUser, action: "block" | "unblock" | "set_role", role?: AdminUser["role"]) {
    const actionText = action === "block" ? "бұғаттау" : action === "unblock" ? "бұғаттан шығару" : `рөлін ${roleLabel(role || "teacher")} ету`;
    if (!window.confirm(`${user.email} аккаунтын ${actionText} әрекетін орындайсыз ба?`)) return;
    setBusyAction(user.id);
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, action, ...(role ? { role } : {}) }),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(errorText(result, "Пайдаланушыны өзгерту мүмкін болмады."));
      notify("Пайдаланушы өзгерістері сақталды.");
      await loadUsers(userQuery, userPage);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Пайдаланушыны өзгерту мүмкін болмады.");
    } finally {
      setBusyAction("");
    }
  }

  async function removeUser(user: AdminUser) {
    if (!window.confirm(`${user.email} аккаунтын және оның деректерін біржола жою керек пе?`)) return;
    if (window.prompt("Растау үшін DELETE деп жазыңыз.") !== "DELETE") return;
    setBusyAction(user.id);
    try {
      const response = await fetch("/api/admin/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, confirmation: "DELETE" }),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(errorText(result, "Аккаунтты жою мүмкін болмады."));
      const cleanupIncomplete = result && typeof result === "object" &&
        "cleanupWarnings" in result && Array.isArray(result.cleanupWarnings) &&
        result.cleanupWarnings.length > 0;
      notify(cleanupIncomplete
        ? "Аккаунт жойылды, бірақ кейбір файлдарды сақтау қоймасынан тазарту аяқталмады."
        : "Аккаунт жойылды.");
      await loadUsers(userQuery, userPage);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Аккаунтты жою мүмкін болмады.");
    } finally {
      setBusyAction("");
    }
  }

  async function checkAi() {
    setBusyAction("ai-check");
    setConnectionMessage("");
    try {
      const response = await fetch("/api/ai/status", { method: "POST" });
      const result: unknown = await response.json();
      const models = result && typeof result === "object" && "availableModels" in result &&
        Array.isArray(result.availableModels)
        ? result.availableModels.filter((model): model is string => typeof model === "string")
        : [];
      const baseMessage = result && typeof result === "object" && "message" in result && typeof result.message === "string"
        ? result.message
        : errorText(result, "AI API байланысын тексеру мүмкін болмады.");
      const message = models.length > 0
        ? `${baseMessage} Қолжетімді модельдер: ${models.join(", ")}`
        : baseMessage;
      setConnectionMessage(message);
      if (!response.ok) throw new Error(message);
    } catch (error) {
      setConnectionMessage(error instanceof Error ? error.message : "AI API байланысын тексеру мүмкін болмады.");
    } finally {
      setBusyAction("");
    }
  }

  async function sendSupportReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedConversation || !reply.trim()) return;
    setBusyAction("support");
    try {
      const response = await fetch(`/api/support/conversations/${encodeURIComponent(selectedConversation)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: reply }),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(errorText(result, "Жауапты жіберу мүмкін болмады."));
      setReply("");
      await loadSupportMessages(selectedConversation);
      await loadSupport();
      notify("Жауап жіберілді.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Жауапты жіберу мүмкін болмады.");
    } finally {
      setBusyAction("");
    }
  }

  async function closeSupport() {
    if (!selectedConversation || !window.confirm("Бұл қолдау сұрауын жабасыз ба?")) return;
    const response = await fetch(`/api/support/conversations/${encodeURIComponent(selectedConversation)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "closed" }),
    });
    const result: unknown = await response.json();
    if (!response.ok) {
      notify(errorText(result, "Сұрауды жабу мүмкін болмады."));
      return;
    }
    await loadSupport();
    notify("Сұрау жабылды.");
  }

  async function savePlatformSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    const result: unknown = await response.json();
    if (!response.ok) {
      notify(errorText(result, "Баптауларды сақтау мүмкін болмады."));
      return;
    }
    notify("Платформа баптаулары сақталды.");
  }

  const menu = (
    <nav className="flex gap-2 overflow-x-auto pb-2 lg:block lg:space-y-1 lg:overflow-visible lg:pb-0" aria-label="Әкімші бөлімдері">
      {tabs.map(({ id, title, icon: Icon }) => <button key={id} type="button" onClick={() => chooseTab(id)} aria-current={tab === id ? "page" : undefined} className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition lg:w-full lg:text-sm ${tab === id ? "bg-[#EDF1E9] text-[#244B36]" : "text-slate-500 hover:bg-slate-50"}`}><Icon size={16} />{title}</button>)}
    </nav>
  );

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 animate-fade-in">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="mb-3 inline-flex items-center gap-2 rounded-full border border-purple-100 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700"><Shield size={14} /> Қауіпсіз әкімші аймағы</p><h1 className="text-3xl font-extrabold tracking-tight text-navy">Әкімші панелі</h1><p className="mt-2 text-sm text-slate-500">Нақты Supabase деректері · рөлдер серверде тексеріледі.</p></div><button type="button" onClick={() => { if (tab === "users") void loadUsers(userQuery, userPage); else if (tab === "support") void loadSupport(); else if (tab === "settings") void loadSettings(); else void loadOverview(days); }} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Жаңарту</button></section>

      <div className="dashboard-card p-2 lg:hidden">{menu}</div>
      <div className="grid gap-6 lg:grid-cols-[245px_1fr]">
        <aside className="dashboard-card hidden h-fit p-3 lg:block">{menu}</aside>
        <main className="min-w-0 space-y-5">
          {apiError && <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700"><CircleAlert size={17} className="mt-0.5 shrink-0" />{apiError}</p>}

          {(tab === "overview" || tab === "system") && <>
            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <StatCard title="Барлық пайдаланушы" value={analytics?.total_users} icon={Users} loading={loading} />
              <StatCard title="Мұғалімдер" value={analytics?.teacher_count} icon={Users} loading={loading} />
              <StatCard title="Белсенді (7 күн)" value={analytics?.active_users} icon={Activity} loading={loading} />
              <StatCard title="AI сұраулары" value={analytics?.ai_requests} icon={Bot} loading={loading} />
              <StatCard title="Құрылған материал" value={analytics?.document_count} icon={MessageSquareText} loading={loading} />
              <StatCard title="ҚМЖ / КМЖ" value={analytics?.lesson_plan_count} icon={Shield} loading={loading} />
            </section>
            <section className="dashboard-card p-5 sm:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-navy">Белсенділік статистикасы</h2><p className="mt-1 text-xs text-slate-400">Дерекқордағы тіркелімдер, AI сұраулары және құжаттар</p></div><div className="flex gap-2">{([7, 30] as const).map((value) => <button key={value} type="button" aria-pressed={days === value} onClick={() => setDays(value)} className={`rounded-lg px-3 py-2 text-xs font-bold ${days === value ? "bg-[#244B36] text-white" : "bg-slate-100 text-slate-600"}`}>{value} күн</button>)}</div></div>
              {analytics?.daily.length ? <ActivityChart data={analytics.daily} /> : <p className="py-12 text-center text-sm text-slate-400">{loading ? "Статистика жүктеліп жатыр..." : "Осы кезеңге дерек жоқ."}</p>}
            </section>
            {tab === "system" && <section className="grid gap-4 xl:grid-cols-2"><div className="dashboard-card p-5"><h2 className="font-bold text-navy">Жүйе күйі</h2><StatusRow icon={Database} title="Supabase Database" status={supabaseStatus} good={supabaseStatus === "Қосылған"} /><StatusRow icon={Bot} title="Lareper AI" status={aiStatus?.configured ? "Конфигурацияланған" : "Конфигурацияланбаған"} good={Boolean(aiStatus?.configured)} /><p className="mt-2 text-xs leading-5 text-slate-400">AI конфигурациясының болуы нақты API жауабын растау емес. Байланысты AI басқару бөлімінен тексеріңіз.</p></div><div className="dashboard-card p-5"><h2 className="mb-3 font-bold text-navy">Әкімші әрекеттері</h2>{analytics?.admin_actions.length ? <div className="space-y-3">{analytics.admin_actions.map((item, index) => <div key={`${item.created_at}-${index}`} className="border-b border-slate-50 pb-2"><p className="text-xs font-semibold text-slate-700">{item.action}</p><p className="mt-1 break-all text-[10px] text-slate-400">{formatDate(item.created_at)} · {item.actor_id || "Жүйе"}</p></div>)}</div> : <p className="text-sm text-slate-400">Әзірге жүйелік әрекет жоқ.</p>}</div></section>}
          </>}

          {tab === "users" && <section className="dashboard-card overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-bold text-navy">Пайдаланушылар</h2><p className="mt-1 text-xs text-slate-400">Іздеу, рөл және аккаунт күйін сервер арқылы басқару</p></div><form onSubmit={(event) => { event.preventDefault(); setUserPage(1); void loadUsers(userQuery, 1); }} className="relative w-full sm:max-w-sm"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={userQuery} onChange={(event) => setUserQuery(event.target.value)} placeholder="Аты немесе email..." className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none focus:border-[#78866A]" /></form></div>
            <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-slate-50 text-slate-400"><tr><th className="px-4 py-3 font-semibold">Пайдаланушы</th><th className="px-4 py-3 font-semibold">Тіркелген</th><th className="px-4 py-3 font-semibold">Соңғы белсенділік</th><th className="px-4 py-3 font-semibold">Email</th><th className="px-4 py-3 font-semibold">Әрекет</th></tr></thead><tbody>{users.map((user) => <tr key={user.id} className="border-t border-slate-100"><td className="px-4 py-3"><p className="font-bold text-navy">{user.fullName || "Аты көрсетілмеген"}</p><p className="mt-1 text-[10px] text-slate-400">{user.email}</p><span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] ${user.emailConfirmed ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{user.emailConfirmed ? "Email расталған" : "Расталмаған"}</span></td><td className="px-4 py-3 text-slate-500">{formatDate(user.registeredAt)}</td><td className="px-4 py-3 text-slate-500">{formatDate(user.lastActivityAt)}</td><td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">{roleLabel(user.role)}</span>{user.blocked && <span className="ml-1 rounded-full bg-rose-50 px-2 py-1 text-[10px] text-rose-600">Бұғатталған</span>}</td><td className="px-4 py-3"><div className="flex flex-wrap items-center gap-2">{user.role !== "super_admin" && <><select aria-label={`${user.email} рөлі`} value={user.role} disabled={busyAction === user.id} onChange={(event) => void mutateUser(user, "set_role", event.target.value as AdminUser["role"])} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[10px]"><option value="teacher">Мұғалім</option><option value="admin">Admin</option>{actorRole === "super_admin" && <option value="super_admin">Super Admin</option>}</select><button type="button" disabled={busyAction === user.id} onClick={() => void mutateUser(user, user.blocked ? "unblock" : "block")} className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">{user.blocked ? "Ашу" : "Бұғаттау"}</button><button type="button" disabled={busyAction === user.id} onClick={() => void removeUser(user)} className="rounded-lg border border-rose-100 px-2.5 py-1.5 font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50">Жою</button></>}</div></td></tr>)}</tbody></table></div>
            <div className="flex items-center justify-between border-t border-slate-100 p-4"><span className="text-xs text-slate-400">Бет {userPage}</span><div className="flex gap-2"><button type="button" disabled={userPage <= 1 || loading} onClick={() => setUserPage((page) => page - 1)} className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"><ChevronLeft size={15} /></button><button type="button" disabled={!hasMoreUsers || loading} onClick={() => setUserPage((page) => page + 1)} className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"><ChevronRight size={15} /></button></div></div>
          </section>}

          {tab === "support" && <section className="dashboard-card grid min-h-[580px] overflow-hidden xl:grid-cols-[340px_1fr]"><aside className="border-b border-slate-100 xl:border-b-0 xl:border-r"><div className="border-b border-slate-100 p-4"><h2 className="font-bold text-navy">Барлық сұраулар</h2><p className="mt-1 text-xs text-slate-400">{support.length} сұрау</p></div><div className="max-h-[520px] overflow-y-auto p-2">{support.map((item) => <button key={item.id} type="button" onClick={() => { setSelectedConversation(item.id); router.replace(`/admin?tab=support&conversation=${item.id}`); }} className={`mb-1 w-full rounded-xl p-3 text-left ${selectedConversation === item.id ? "bg-[#EDF1E9]" : "hover:bg-slate-50"}`}><div className="flex justify-between gap-2"><span className="line-clamp-1 text-xs font-bold text-navy">{item.subject}</span>{item.unread_count > 0 && <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] text-white">{item.unread_count}</span>}</div><p className="mt-1 text-[10px] text-slate-500">{item.user_name} · {formatDate(item.updated_at)}</p><p className="mt-1 line-clamp-1 text-[10px] text-slate-400">{item.latest_message?.body || ""}</p></button>)}</div></aside><div className="flex min-h-[580px] flex-col">{selectedSupport ? <><div className="flex items-start justify-between border-b border-slate-100 p-4 sm:p-5"><div><h2 className="font-bold text-navy">{selectedSupport.subject}</h2><p className="mt-1 text-xs text-slate-400">{selectedSupport.user_name} · {selectedSupport.status === "open" ? "Ашық" : "Жабық"}</p></div>{selectedSupport.status === "open" && <button type="button" onClick={() => void closeSupport()} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Сұрауды жабу</button>}</div><div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">{supportMessages.map((message) => <div key={message.id} className={`flex ${message.sender_id === selectedSupport.user_id ? "justify-start" : "justify-end"}`}><div className="max-w-[85%] rounded-2xl bg-slate-100 px-4 py-3"><p className="mb-1 text-[10px] font-semibold text-slate-400">{message.sender_id === selectedSupport.user_id ? selectedSupport.user_name : "Әкімші"}</p><p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{message.body}</p><p className="mt-2 text-right text-[10px] text-slate-400">{formatDate(message.created_at)}</p></div></div>)}</div>{selectedSupport.status === "open" && <form onSubmit={sendSupportReply} className="flex gap-2 border-t border-slate-100 p-4"><textarea required maxLength={10000} value={reply} onChange={(event) => setReply(event.target.value)} rows={2} placeholder="Жауап жазыңыз..." className="min-h-11 flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#78866A]" /><button disabled={busyAction === "support" || !reply.trim()} className="h-11 rounded-xl bg-[#244B36] px-4 text-sm font-bold text-white disabled:opacity-50">{busyAction === "support" ? <LoaderCircle size={16} className="animate-spin" /> : "Жіберу"}</button></form>}</> : <div className="flex flex-1 flex-col items-center justify-center p-8 text-center"><MessageSquareText size={28} className="text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-600">Сұрауды таңдаңыз</p></div>}</div></section>}

          {tab === "ai" && <section className="space-y-4"><div className="grid gap-4 sm:grid-cols-2"><div className="dashboard-card p-5"><div className="flex items-center gap-2"><Bot size={18} className="text-[#244B36]" /><h2 className="font-bold text-navy">AI провайдері</h2></div><p className="mt-4 text-xs text-slate-400">Конфигурация</p><p className="mt-1 text-lg font-bold text-navy">{aiStatus?.provider || "Белгісіз"}</p><p className="mt-4 text-xs text-slate-400">Модель</p><p className="mt-1 break-all text-sm font-semibold text-slate-700">{aiStatus?.model || "Бапталмаған"}</p><p className="mt-4 text-xs text-slate-500">API кілті көрсетілмейді.</p></div><div className="dashboard-card p-5"><h2 className="font-bold text-navy">Қосылым күйі</h2><StatusRow icon={Bot} title="Сервер конфигурациясы" status={aiStatus?.configured ? "Дайын" : "Кілт/модель қажет"} good={Boolean(aiStatus?.configured)} /><StatusRow icon={Database} title="Сурет генерациясы" status={aiStatus?.imageConfigured ? "Конфигурацияланған" : "Өшірулі"} good={Boolean(aiStatus?.imageConfigured)} /><button type="button" disabled={busyAction === "ai-check"} onClick={() => void checkAi()} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#244B36] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busyAction === "ai-check" ? <LoaderCircle size={16} className="animate-spin" /> : <Bot size={16} />} Lareper API-ді тексеру</button>{connectionMessage && <p role="status" className="mt-3 text-xs leading-5 text-slate-600">{connectionMessage}</p>}</div></div><div className="dashboard-card p-5"><h2 className="font-bold text-navy">Соңғы AI қателері</h2>{analytics?.recent_errors.length ? <div className="mt-3 space-y-3">{analytics.recent_errors.map((item, index) => <div key={`${item.created_at}-${index}`} className="flex flex-wrap justify-between gap-2 border-b border-slate-50 pb-2"><span className="text-xs font-semibold text-slate-700">{item.operation} · {item.model}</span><span className="text-[10px] text-slate-400">{formatDate(item.created_at)}</span></div>)}</div> : <p className="mt-3 text-sm text-slate-400">Тіркелген AI қатесі жоқ.</p>}</div></section>}

          {tab === "settings" && <section className="dashboard-card p-5 sm:p-7"><h2 className="font-bold text-navy">Платформа параметрлері</h2><p className="mt-1 text-xs text-slate-400">{actorRole === "super_admin" ? "Тек super_admin өзгерте алады." : "Көру режимі · өзгертуге super_admin құқығы қажет."}</p><form onSubmit={savePlatformSettings} className="mt-5 space-y-4"><label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Сайт атауы</span><input required maxLength={80} readOnly={actorRole !== "super_admin"} value={settings.siteName} onChange={(event) => setSettings({ ...settings, siteName: event.target.value })} className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-[#78866A] read-only:opacity-70" /></label><label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Платформа туралы</span><textarea maxLength={1000} readOnly={actorRole !== "super_admin"} value={settings.platformInfo} onChange={(event) => setSettings({ ...settings, platformInfo: event.target.value })} rows={4} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm outline-none focus:border-[#78866A] read-only:opacity-70" /></label>{actorRole === "super_admin" && <button type="submit" className="rounded-xl bg-[#244B36] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#1A3928]">Параметрлерді сақтау</button>}</form></section>}
        </main>
      </div>
    </div>
  );
}

function roleLabel(role: AdminUser["role"]) {
  return role === "super_admin" ? "Super Admin" : role === "admin" ? "Admin" : "Мұғалім";
}
function StatCard({ title, value, icon: Icon, loading }: { title: string; value: number | undefined; icon: typeof Gauge; loading: boolean }) {
  return (
    <div className="dashboard-card p-4" aria-busy={loading && value === undefined}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-slate-400">{title}</p>
        <Icon size={17} className="text-[#78866A]" />
      </div>
      <p className="mt-3 text-2xl font-extrabold text-navy">
        {loading && value === undefined
          ? <span className="skeleton block h-8 w-20 rounded-lg" aria-label="Жүктелуде" />
          : (value ?? "—")}
      </p>
    </div>
  );
}
function StatusRow({ icon: Icon, title, status, good }: { icon: typeof Gauge; title: string; status: string; good: boolean }) {
  return <div className="mt-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-3"><span className="flex items-center gap-2 text-xs font-semibold text-slate-600"><Icon size={15} />{title}</span><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${good ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{status}</span></div>;
}
function ActivityChart({ data }: { data: Analytics["daily"] }) {
  const max = Math.max(1, ...data.flatMap((item) => [item.users, item.requests, item.documents]));
  return <div className="overflow-x-auto"><div className="flex min-w-[650px] items-end gap-2 border-b border-slate-100 pb-3 pt-5" style={{ height: 220 }}>{data.map((item) => <div key={item.date} className="flex h-full min-w-0 flex-1 items-end justify-center gap-1" title={`${item.date} · тіркелім ${item.users}, AI ${item.requests}, құжат ${item.documents}`}><div className="w-2 rounded-t bg-[#78866A]" style={{ height: item.users ? `${Math.max(3, item.users / max * 100)}%` : 0 }} /><div className="w-2 rounded-t bg-[#244B36]" style={{ height: item.requests ? `${Math.max(3, item.requests / max * 100)}%` : 0 }} /><div className="w-2 rounded-t bg-[#B7C3A8]" style={{ height: item.documents ? `${Math.max(3, item.documents / max * 100)}%` : 0 }} /></div>)}</div><div className="mt-2 flex min-w-[650px] justify-between text-[9px] text-slate-400">{data.map((item) => <span key={item.date}>{item.date.slice(5)}</span>)}</div><div className="mt-4 flex flex-wrap gap-4 text-[10px] text-slate-500"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-[#78866A]" />Жаңа аккаунт</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-[#244B36]" />AI сұрауы</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-[#B7C3A8]" />Құжат</span></div></div>;
}

export default function AdminWorkspace() {
  return <Suspense fallback={<div className="dashboard-card p-8 text-sm text-slate-500">Әкімші деректері жүктеліп жатыр...</div>}><AdminContent /></Suspense>;
}
