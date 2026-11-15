"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { useApp } from "@/components/app-provider";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { AiMode } from "@/lib/ai/prompts";
import {
  ArrowUp,
  Bot,
  ChevronDown,
  Copy,
  LoaderCircle,
  MessageSquarePlus,
  MoreHorizontal,
  Pencil,
  Search,
  Square,
  Trash2,
  UserRound,
  WandSparkles,
} from "lucide-react";

type Conversation = {
  id: string;
  title: string;
  mode: AiMode;
  created_at: string;
  updated_at: string;
};

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  status?: "complete" | "failed";
  streaming?: boolean;
};

const modeSchema = z.enum(["assistant", "lesson_plan", "open_lesson", "tasks", "presentation", "document"]);
const conversationSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  mode: modeSchema,
  created_at: z.string(),
  updated_at: z.string(),
});
const conversationListSchema = z.object({
  conversations: z.array(conversationSchema),
});
const conversationDetailSchema = z.object({
  conversation: conversationSchema,
  messages: z.array(z.object({
    id: z.uuid(),
    role: z.enum(["user", "assistant"]),
    content: z.string(),
    status: z.enum(["complete", "failed"]),
    created_at: z.string(),
  })),
});

const modes: { value: AiMode; label: string }[] = [
  { value: "assistant", label: "AI Ассистент" },
  { value: "lesson_plan", label: "ҚМЖ кеңесшісі" },
  { value: "open_lesson", label: "Ашық сабақ" },
  { value: "tasks", label: "Тапсырмалар" },
  { value: "presentation", label: "Презентация" },
  { value: "document", label: "Құжат редакторы" },
];

const suggestions = [
  "7-сынып биологиясына жасуша тақырыбы бойынша сабақ идеясын ұсын",
  "Оқу мақсатына сай қалыптастырушы бағалау тапсырмаларын жоспарла",
  "Сабақтың соңына қысқа әрі мазмұнды рефлексия ұсын",
];

function readError(body: unknown, fallback: string) {
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return fallback;
}

export default function AiChatWorkspace() {
  const { notify } = useApp();
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"signIn" | "signUp">("signIn");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(!supabase);
  const [authBusy, setAuthBusy] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [mode, setMode] = useState<AiMode>("assistant");
  const [query, setQuery] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [pageBusy, setPageBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [openRouterConfigured, setOpenRouterConfigured] = useState<boolean | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    const response = await fetch("/api/ai/conversations", { cache: "no-store" });
    const data: unknown = await response.json();
    if (!response.ok) throw new Error(readError(data, "Диалогтар тізімін жүктеу мүмкін болмады."));
    const parsed = conversationListSchema.safeParse(data);
    if (!parsed.success) throw new Error("Сервер диалогтар тізімін жарамсыз пішімде қайтарды.");
    setConversations(parsed.data.conversations);
  }, []);

  const loadConversation = useCallback(async (id: string) => {
    setPageBusy(true);
    setErrorMessage("");
    try {
      const response = await fetch(`/api/ai/conversations/${id}`, { cache: "no-store" });
      const data: unknown = await response.json();
      if (!response.ok) throw new Error(readError(data, "Диалогты ашу мүмкін болмады."));
      const parsed = conversationDetailSchema.safeParse(data);
      if (!parsed.success) throw new Error("Сервер диалогты жарамсыз пішімде қайтарды.");
      const detail = parsed.data;
      setConversationId(detail.conversation.id);
      setMode(detail.conversation.mode);
      setMessages(detail.messages);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Диалогты ашу мүмкін болмады.");
    } finally {
      setPageBusy(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/ai/status")
      .then((response) => response.json())
      .then((result: { openRouterConfigured?: boolean }) => {
        if (active) setOpenRouterConfigured(result.openRouterConfigured === true);
      })
      .catch(() => {
        if (active) setOpenRouterConfigured(false);
      });

    if (!supabase) {
      return () => {
        active = false;
      };
    }
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setErrorMessage("Мұғалім аккаунтын тексеру мүмкін болмады.");
      setUserEmail(data.session?.user.email || null);
      setAuthReady(true);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user.email || null);
      setErrorMessage("");
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    if (!userEmail) return;
    const timer = window.setTimeout(() => {
      loadConversations().catch((error: unknown) => {
        setErrorMessage(error instanceof Error ? error.message : "Диалогтарды жүктеу мүмкін болмады.");
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [userEmail, loadConversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setErrorMessage("Supabase URL және Publishable Key параметрлерін .env.local файлына енгізіңіз.");
      return;
    }
    setAuthBusy(true);
    setErrorMessage("");
    try {
      const result = authMode === "signIn"
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
      if (result.error) throw result.error;
      if (!result.data.session) {
        setErrorMessage("Тіркелу сілтемесі email-ге жіберілді. Поштаны растаған соң кіріңіз.");
        return;
      }
      setUserEmail(result.data.user?.email || email.trim());
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Аккаунтқа кіру мүмкін болмады.");
    } finally {
      setAuthBusy(false);
    }
  }

  function startNewChat() {
    abortRef.current?.abort();
    setConversationId(null);
    setMessages([]);
    setInput("");
    setErrorMessage("");
    setMode("assistant");
  }

  async function sendMessage(event?: FormEvent<HTMLFormElement>, suggestedText?: string) {
    event?.preventDefault();
    const text = (suggestedText ?? input).trim();
    if (!text || busy) return;
    if (!userEmail) {
      setErrorMessage("AI көмекшіні пайдалану үшін аккаунтқа кіріңіз.");
      return;
    }

    setBusy(true);
    setErrorMessage("");
    setInput("");
    const localUserId = crypto.randomUUID();
    const localAssistantId = crypto.randomUUID();
    setMessages((current) => [
      ...current,
      { id: localUserId, role: "user", content: text },
      { id: localAssistantId, role: "assistant", content: "", streaming: true },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message: text, mode }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const result: unknown = await response.json();
        throw new Error(readError(result, "AI сұрауын орындау мүмкін болмады."));
      }
      if (!response.body) throw new Error("Серверден ағындық жауап алынбады.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let complete = false;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let boundary = buffer.indexOf("\n\n");
        while (boundary >= 0) {
          const block = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const eventName = block.split("\n").find((line) => line.startsWith("event:"))?.slice(6).trim();
          const dataLine = block.split("\n").find((line) => line.startsWith("data:"))?.slice(5).trim();
          if (dataLine) {
            const payload: unknown = JSON.parse(dataLine);
            if (eventName === "meta" && payload && typeof payload === "object" && "conversationId" in payload && typeof payload.conversationId === "string") {
              setConversationId(payload.conversationId);
            } else if (eventName === "token" && payload && typeof payload === "object" && "text" in payload && typeof payload.text === "string") {
              setMessages((current) => current.map((item) =>
                item.id === localAssistantId
                  ? { ...item, content: item.content + payload.text }
                  : item,
              ));
            } else if (eventName === "error") {
              const details = payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string"
                ? payload.message
                : "OpenRouter жауабын алу мүмкін болмады.";
              setErrorMessage(details);
            } else if (eventName === "done") {
              complete = true;
            }
          }
          boundary = buffer.indexOf("\n\n");
        }
      }
      if (!controller.signal.aborted) {
        setMessages((current) => current.map((item) =>
          item.id === localAssistantId ? { ...item, streaming: false } : item,
        ));
        if (complete) await loadConversations();
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setErrorMessage(error instanceof Error ? error.message : "AI сұрауын орындау мүмкін болмады.");
        setMessages((current) => current.filter((item) => item.id !== localAssistantId));
        setInput(text);
      }
    } finally {
      abortRef.current = null;
      if (controller.signal.aborted) {
        setMessages((current) => current.map((item) =>
          item.streaming ? { ...item, streaming: false } : item,
        ));
      }
      setBusy(false);
    }
  }

  async function renameConversation(conversation: Conversation) {
    const title = window.prompt("Диалог атауы", conversation.title)?.trim();
    if (!title || title === conversation.title) return;
    try {
      const response = await fetch(`/api/ai/conversations/${conversation.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data: unknown = await response.json();
      if (!response.ok) throw new Error(readError(data, "Диалог атауын сақтау мүмкін болмады."));
      await loadConversations();
      notify("Диалог атауы жаңартылды.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Диалог атауын сақтау мүмкін болмады.");
    } finally {
      setMenuId(null);
    }
  }

  async function deleteConversation(conversation: Conversation) {
    if (!window.confirm(`«${conversation.title}» диалогын жоясыз ба?`)) return;
    try {
      const response = await fetch(`/api/ai/conversations/${conversation.id}`, { method: "DELETE" });
      const data: unknown = await response.json();
      if (!response.ok) throw new Error(readError(data, "Диалогты жою мүмкін болмады."));
      if (conversationId === conversation.id) startNewChat();
      await loadConversations();
      notify("Диалог жойылды.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Диалогты жою мүмкін болмады.");
    } finally {
      setMenuId(null);
    }
  }

  async function copyMessage(content: string) {
    try {
      await navigator.clipboard.writeText(content);
      notify("Жауап көшірілді.");
    } catch {
      setErrorMessage("Көшіру мүмкін болмады. Браузердің алмасу буферіне рұқсатын тексеріңіз.");
    }
  }

  const visibleConversations = conversations.filter((conversation) =>
    conversation.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  const activeTitle = conversations.find((conversation) => conversation.id === conversationId)?.title;

  if (!authReady) {
    return <div className="dashboard-card p-8 text-sm text-slate-500">AI жұмыс кеңістігі жүктеліп жатыр...</div>;
  }

  if (!userEmail) {
    return (
      <div className="mx-auto max-w-[880px] space-y-6">
        <section>
          <p className="text-sm font-semibold text-[#78866A]">AI жұмыс кеңістігі</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy">Мұғалімге арналған AI көмекші</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Диалогтар Supabase-та аккаунтыңызға байланыстырылып сақталады. Жалғастыру үшін мұғалім аккаунтына кіріңіз.</p>
        </section>
        <form onSubmit={handleAuth} className="dashboard-card max-w-lg space-y-4 p-6">
          <div className="flex gap-2">
            <button type="button" onClick={() => setAuthMode("signIn")} aria-pressed={authMode === "signIn"} className={`rounded-lg px-3 py-2 text-sm font-semibold ${authMode === "signIn" ? "bg-[#EDF1E9] text-[#244B36]" : "text-slate-500"}`}>Кіру</button>
            <button type="button" onClick={() => setAuthMode("signUp")} aria-pressed={authMode === "signUp"} className={`rounded-lg px-3 py-2 text-sm font-semibold ${authMode === "signUp" ? "bg-[#EDF1E9] text-[#244B36]" : "text-slate-500"}`}>Тіркелу</button>
          </div>
          <label className="block text-sm font-medium text-slate-700">Email
            <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 outline-none focus:border-[#78866A]" />
          </label>
          <label className="block text-sm font-medium text-slate-700">Құпиясөз
            <input required type="password" autoComplete={authMode === "signIn" ? "current-password" : "new-password"} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 outline-none focus:border-[#78866A]" />
          </label>
          {errorMessage && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{errorMessage}</p>}
          <button type="submit" disabled={authBusy || !supabase} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#244B36] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
            {authBusy && <LoaderCircle size={16} className="animate-spin" />}
            {authMode === "signIn" ? "Аккаунтқа кіру" : "Мұғалім ретінде тіркелу"}
          </button>
          {!supabase && <p className="text-xs leading-5 text-amber-700">Supabase-тың Publishable Key және URL параметрлерін .env.local файлына қосыңыз.</p>}
          <p className="text-xs leading-5 text-slate-500">OpenRouter API кілті браузерге жіберілмейді; нақты генерация үшін сервердегі <code>OPENROUTER_API_KEY</code> қажет.</p>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto grid min-h-[calc(100vh-150px)] max-w-[1500px] gap-4 lg:grid-cols-[270px_minmax(0,1fr)]">
      <aside className="dashboard-card flex min-h-[260px] flex-col overflow-hidden">
        <div className="border-b border-slate-100 p-4">
          <button type="button" onClick={startNewChat} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#244B36] px-3 py-2.5 text-sm font-semibold text-white hover:bg-[#1A3928]">
            <MessageSquarePlus size={16} /> Жаңа чат
          </button>
          <label className="relative mt-3 block">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Диалогтарды іздеу" placeholder="Диалогтарды іздеу" className="h-9 w-full rounded-lg border border-slate-200 bg-[#F6F7F4] pl-9 pr-3 text-xs outline-none focus:border-[#78866A]" />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {visibleConversations.length === 0 ? (
            <p className="px-3 py-5 text-xs leading-5 text-slate-400">{query ? "Сәйкес диалог табылмады." : "Әзірге сақталған диалог жоқ."}</p>
          ) : visibleConversations.map((conversation) => (
            <div key={conversation.id} className="group relative flex items-center">
              <button type="button" onClick={() => void loadConversation(conversation.id)} className={`min-w-0 flex-1 rounded-lg px-3 py-2.5 text-left text-xs ${conversation.id === conversationId ? "bg-[#EDF1E9] text-[#244B36]" : "text-slate-600 hover:bg-slate-50"}`}>
                <span className="block truncate font-semibold">{conversation.title}</span>
                <span className="mt-1 block text-[10px] opacity-70">{new Date(conversation.updated_at).toLocaleDateString("kk-KZ")}</span>
              </button>
              <button type="button" onClick={() => setMenuId(menuId === conversation.id ? null : conversation.id)} aria-label="Диалог әрекеттері" className="mr-1 rounded-md p-1.5 text-slate-400 hover:bg-white hover:text-slate-700">
                <MoreHorizontal size={16} />
              </button>
              {menuId === conversation.id && (
                <div className="absolute right-2 top-10 z-20 w-40 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                  <button type="button" onClick={() => void renameConversation(conversation)} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs text-slate-600 hover:bg-slate-50"><Pencil size={13} /> Атауын өзгерту</button>
                  <button type="button" onClick={() => void deleteConversation(conversation)} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs text-rose-600 hover:bg-rose-50"><Trash2 size={13} /> Жою</button>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="border-t border-slate-100 px-4 py-3 text-[11px] text-slate-500">{userEmail}</div>
      </aside>

      <section className="dashboard-card flex min-h-[560px] flex-col overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EDF1E9] text-[#244B36]"><Bot size={19} /></div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-navy">{activeTitle || "AI Ассистент"}</h1>
              <p className="text-[11px] text-slate-500">{openRouterConfigured ? "OpenRouter серверде бапталған" : "OpenRouter кілті бапталмаған"}</p>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-500">
            Режим
            <span className="relative">
              <select value={mode} onChange={(event) => setMode(event.target.value as AiMode)} className="h-9 max-w-[175px] appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium text-slate-700 outline-none focus:border-[#78866A]">
                {modes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
              <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            </span>
          </label>
        </header>

        {!openRouterConfigured && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 sm:px-6">
            <span>Нақты жауап алу үшін серверде OpenRouter API кілтін баптау қажет. Demo жауап қолданылмайды.</span>
            <Link href="/settings" className="font-semibold underline underline-offset-2">Баптауды көру</Link>
          </div>
        )}

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {pageBusy ? (
            <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500"><LoaderCircle size={16} className="animate-spin" /> Диалог ашылып жатыр...</div>
          ) : messages.length === 0 ? (
            <div className="mx-auto flex max-w-[700px] flex-col items-center py-8 text-center sm:py-14">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E4E7E0] bg-[#EDF1E9] text-[#244B36]"><WandSparkles size={24} /></div>
              <h2 className="mt-5 text-xl font-semibold tracking-tight text-navy">Сабаққа дайындықты бірге бастаңыз</h2>
              <p className="mt-2 max-w-lg text-sm leading-6 text-slate-500">Пән, сынып, тақырып және оқу мақсатын жазыңыз. Жауап OpenRouter арқылы серверде жасалып, диалогыңыз аккаунтыңызда сақталады.</p>
              <div className="mt-6 grid w-full gap-2 text-left sm:grid-cols-3">
                {suggestions.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => void sendMessage(undefined, suggestion)} disabled={!openRouterConfigured} className="rounded-lg border border-slate-200 bg-white p-3 text-xs leading-5 text-slate-600 transition hover:border-[#78866A] hover:bg-[#F6F7F4] disabled:cursor-not-allowed disabled:opacity-50">{suggestion}</button>
                ))}
              </div>
            </div>
          ) : messages.map((message) => (
            <article key={message.id} className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
              {message.role === "assistant" && <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EDF1E9] text-[#244B36]"><Bot size={16} /></div>}
              <div className={`max-w-[min(85%,780px)] rounded-xl px-4 py-3 ${message.role === "user" ? "bg-[#244B36] text-white" : "border border-slate-100 bg-[#FBFCFA] text-slate-700"}`}>
                <div className="mb-1 flex items-center gap-2 text-[10px] font-semibold opacity-70">{message.role === "user" ? <><UserRound size={12} /> Сіз</> : <><Bot size={12} /> AI көмекші</>}</div>
                {message.content ? <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6">{message.content}</pre> : message.streaming ? <span className="inline-flex items-center gap-2 py-1 text-xs text-slate-400"><LoaderCircle size={13} className="animate-spin" /> Жауап дайындалып жатыр...</span> : null}
                {message.streaming && message.content && <span className="ml-1 inline-block h-4 w-1 animate-pulse bg-[#78866A] align-middle" />}
                {message.role === "assistant" && message.content && !message.streaming && (
                  <button type="button" onClick={() => void copyMessage(message.content)} aria-label="Жауапты көшіру" className="mt-2 inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-[#244B36]"><Copy size={12} /> Көшіру</button>
                )}
              </div>
              {message.role === "user" && <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F0F1EF] text-slate-500"><UserRound size={16} /></div>}
            </article>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {errorMessage && (
          <div role="alert" className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 sm:mx-6">
            <span>{errorMessage}</span>
            {!openRouterConfigured && <Link href="/settings" className="font-semibold underline">Қажетті баптаулар</Link>}
          </div>
        )}

        <form onSubmit={(event) => void sendMessage(event)} className="border-t border-slate-100 p-3 sm:p-5">
          <div className="mx-auto max-w-[900px] rounded-xl border border-slate-200 bg-white focus-within:border-[#78866A]">
            <textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void sendMessage();
              }
            }} disabled={busy} aria-label="AI көмекшіге хабарлама" placeholder="Сұрағыңызды жазыңыз..." rows={2} maxLength={8000} className="max-h-40 min-h-14 w-full resize-y bg-transparent px-4 pt-3 text-sm leading-6 text-navy outline-none placeholder:text-slate-400 disabled:opacity-60" />
            <div className="flex items-center justify-between gap-3 px-3 pb-2.5">
              <span className="text-[10px] text-slate-400">Enter — жіберу · Shift+Enter — жаңа жол</span>
              {busy ? (
                <button type="button" onClick={() => abortRef.current?.abort()} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Square size={12} /> Тоқтату</button>
              ) : (
                <button type="submit" disabled={!input.trim() || !openRouterConfigured} aria-label="Хабарлама жіберу" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#244B36] text-white hover:bg-[#1A3928] disabled:cursor-not-allowed disabled:opacity-40"><ArrowUp size={17} /></button>
              )}
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
