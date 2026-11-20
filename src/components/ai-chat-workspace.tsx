"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { AiMode } from "@/lib/ai/prompts";
import {
  ArrowUp,
  Copy,
  MessageSquarePlus,
  MoreHorizontal,
  Pencil,
  Sparkles,
  Square,
  Trash2,
  UserRound,
} from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Input, SearchInput, Select } from "@/components/ui/field";
import { Card, EmptyState, Skeleton, Badge } from "@/components/ui/feedback";
import { Dialog } from "@/components/ui/dialog";
import { LogoMark } from "@/components/brand/Logo";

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
const conversationListSchema = z.object({ conversations: z.array(conversationSchema) });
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

function readError(body: unknown, fallback: string) {
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") return body.error;
  return fallback;
}

export default function AiChatWorkspace() {
  const { notify, locale } = useApp();
  const isRu = locale === "ru";
  const common = translations[locale].common;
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
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<Conversation | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const t = isRu
    ? {
      workspace: "AI-пространство", title: "AI-помощник для учителя",
      intro: "Диалоги сохраняются в Supabase и привязаны к вашему аккаунту. Войдите, чтобы продолжить.",
      signIn: "Войти", signUp: "Регистрация", email: "Email", password: "Пароль",
      signInBtn: "Войти в аккаунт", signUpBtn: "Зарегистрироваться как учитель",
      confirmEmail: "Ссылка подтверждения отправлена на email. Подтвердите почту и войдите.",
      authFailed: "Не удалось войти в аккаунт.",
      accountFailed: "Не удалось проверить аккаунт учителя.",
      noSupabase: "Добавьте Publishable Key и URL Supabase в .env.local.",
      keyNote: "API-ключ Lareper не передаётся в браузер; храните его только в переменных окружения сервера.",
      newChat: "Новый чат", searchChats: "Поиск диалогов",
      noChats: "Сохранённых диалогов пока нет.", noMatch: "Подходящих диалогов не найдено.",
      chatActions: "Действия с диалогом", rename: "Переименовать", delete: "Удалить",
      renameTitle: "Название диалога", renameSaved: "Название диалога обновлено.",
      renameFailed: "Не удалось сохранить название диалога.",
      deleteTitle: "Удалить диалог?", deleteBody: "Диалог и его история будут удалены безвозвратно.",
      deleteDone: "Диалог удалён.", deleteFailed: "Не удалось удалить диалог.",
      loadListFailed: "Не удалось загрузить список диалогов.",
      listInvalid: "Сервер вернул список диалогов в некорректном формате.",
      openFailed: "Не удалось открыть диалог.",
      detailInvalid: "Сервер вернул диалог в некорректном формате.",
      opening: "Открываем диалог...",
      mode: "Режим", configured: "Lareper настроен на сервере", notConfigured: "Lareper API не настроен",
      configNotice: "Для реальных ответов настройте Lareper API на сервере. Демо-ответы не используются.",
      viewSettings: "Открыть настройки",
      emptyTitle: "Начнём подготовку к уроку вместе",
      emptyBody: "Напишите предмет, класс, тему и цель обучения. Ответ создаётся на сервере, диалог сохраняется в аккаунте.",
      you: "Вы", assistant: "AI-помощник",
      thinking: "Готовим ответ...", copy: "Копировать", copied: "Ответ скопирован.",
      copyFailed: "Не удалось скопировать. Проверьте разрешение буфера обмена.",
      needLogin: "Войдите в аккаунт, чтобы использовать AI-помощника.",
      requestFailed: "Не удалось выполнить AI-запрос.",
      noStream: "Не получен потоковый ответ от сервера.",
      answerFailed: "Не удалось получить ответ AI.",
      placeholder: "Напишите ваш вопрос...",
      hint: "Enter — отправить · Shift+Enter — новая строка",
      stop: "Остановить", send: "Отправить сообщение",
      messageLabel: "Сообщение AI-помощнику",
      loadingWorkspace: "Загружаем AI-пространство...",
      chats: "Диалоги",
      modes: { assistant: "AI-ассистент", lesson_plan: "Консультант КСП", open_lesson: "Открытый урок", tasks: "Задания", presentation: "Презентация", document: "Редактор документа" } as Record<AiMode, string>,
      suggestions: [
        "Предложи идею урока по теме «Клетка» для 7 класса по биологии",
        "Спланируй задания формирующего оценивания под цель обучения",
        "Предложи короткую содержательную рефлексию в конце урока",
      ],
    }
    : {
      workspace: "AI жұмыс кеңістігі", title: "Мұғалімге арналған AI көмекші",
      intro: "Диалогтар Supabase-та аккаунтыңызға байланыстырылып сақталады. Жалғастыру үшін мұғалім аккаунтына кіріңіз.",
      signIn: "Кіру", signUp: "Тіркелу", email: "Email", password: "Құпиясөз",
      signInBtn: "Аккаунтқа кіру", signUpBtn: "Мұғалім ретінде тіркелу",
      confirmEmail: "Растау сілтемесі email-ге жіберілді. Поштаны растаған соң кіріңіз.",
      authFailed: "Аккаунтқа кіру мүмкін болмады.",
      accountFailed: "Мұғалім аккаунтын тексеру мүмкін болмады.",
      noSupabase: "Supabase-тың Publishable Key және URL параметрлерін .env.local файлына қосыңыз.",
      keyNote: "Lareper API кілті браузерге жіберілмейді; кілтті тек сервердің environment variables бөлімінде сақтаңыз.",
      newChat: "Жаңа чат", searchChats: "Диалогтарды іздеу",
      noChats: "Әзірге сақталған диалог жоқ.", noMatch: "Сәйкес диалог табылмады.",
      chatActions: "Диалог әрекеттері", rename: "Атауын өзгерту", delete: "Жою",
      renameTitle: "Диалог атауы", renameSaved: "Диалог атауы жаңартылды.",
      renameFailed: "Диалог атауын сақтау мүмкін болмады.",
      deleteTitle: "Диалогты жою керек пе?", deleteBody: "Диалог және оның тарихы қайтарылмайтындай жойылады.",
      deleteDone: "Диалог жойылды.", deleteFailed: "Диалогты жою мүмкін болмады.",
      loadListFailed: "Диалогтар тізімін жүктеу мүмкін болмады.",
      listInvalid: "Сервер диалогтар тізімін жарамсыз пішімде қайтарды.",
      openFailed: "Диалогты ашу мүмкін болмады.",
      detailInvalid: "Сервер диалогты жарамсыз пішімде қайтарды.",
      opening: "Диалог ашылып жатыр...",
      mode: "Режим", configured: "Lareper серверде бапталған", notConfigured: "Lareper API бапталмаған",
      configNotice: "Нақты жауап алу үшін серверде Lareper API конфигурациясын баптау қажет. Demo жауап қолданылмайды.",
      viewSettings: "Баптауды көру",
      emptyTitle: "Сабаққа дайындықты бірге бастаңыз",
      emptyBody: "Пән, сынып, тақырып және оқу мақсатын жазыңыз. Жауап серверде жасалып, диалогыңыз аккаунтыңызда сақталады.",
      you: "Сіз", assistant: "AI көмекші",
      thinking: "Жауап дайындалып жатыр...", copy: "Көшіру", copied: "Жауап көшірілді.",
      copyFailed: "Көшіру мүмкін болмады. Браузердің алмасу буферіне рұқсатын тексеріңіз.",
      needLogin: "AI көмекшіні пайдалану үшін аккаунтқа кіріңіз.",
      requestFailed: "AI сұрауын орындау мүмкін болмады.",
      noStream: "Серверден ағындық жауап алынбады.",
      answerFailed: "AI жауабын алу мүмкін болмады.",
      placeholder: "Сұрағыңызды жазыңыз...",
      hint: "Enter — жіберу · Shift+Enter — жаңа жол",
      stop: "Тоқтату", send: "Хабарлама жіберу",
      messageLabel: "AI көмекшіге хабарлама",
      loadingWorkspace: "AI жұмыс кеңістігі жүктеліп жатыр...",
      chats: "Диалогтар",
      modes: { assistant: "AI Ассистент", lesson_plan: "ҚМЖ кеңесшісі", open_lesson: "Ашық сабақ", tasks: "Тапсырмалар", presentation: "Презентация", document: "Құжат редакторы" } as Record<AiMode, string>,
      suggestions: [
        "7-сынып биологиясына жасуша тақырыбы бойынша сабақ идеясын ұсын",
        "Оқу мақсатына сай қалыптастырушы бағалау тапсырмаларын жоспарла",
        "Сабақтың соңына қысқа әрі мазмұнды рефлексия ұсын",
      ],
    };

  const loadConversations = useCallback(async () => {
    const response = await fetch("/api/ai/conversations", { cache: "no-store" });
    const data: unknown = await response.json();
    if (!response.ok) throw new Error(readError(data, t.loadListFailed));
    const parsed = conversationListSchema.safeParse(data);
    if (!parsed.success) throw new Error(t.listInvalid);
    setConversations(parsed.data.conversations);
  }, [t.loadListFailed, t.listInvalid]);

  const loadConversation = useCallback(async (id: string) => {
    setPageBusy(true);
    setErrorMessage("");
    try {
      const response = await fetch(`/api/ai/conversations/${id}`, { cache: "no-store" });
      const data: unknown = await response.json();
      if (!response.ok) throw new Error(readError(data, t.openFailed));
      const parsed = conversationDetailSchema.safeParse(data);
      if (!parsed.success) throw new Error(t.detailInvalid);
      setConversationId(parsed.data.conversation.id);
      setMode(parsed.data.conversation.mode);
      setMessages(parsed.data.messages);
      setListOpen(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : t.openFailed);
    } finally {
      setPageBusy(false);
    }
  }, [t.openFailed, t.detailInvalid]);

  useEffect(() => {
    let active = true;
    fetch("/api/ai/status")
      .then((response) => response.json())
      .then((result: { aiConfigured?: boolean }) => {
        if (active) setAiConfigured(result.aiConfigured === true);
      })
      .catch(() => { if (active) setAiConfigured(false); });

    if (!supabase) return () => { active = false; };
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setErrorMessage(t.accountFailed);
      setUserEmail(data.session?.user.email || null);
      setAuthReady(true);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user.email || null);
      setErrorMessage("");
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, [supabase, t.accountFailed]);

  useEffect(() => {
    if (!userEmail) return;
    const timer = window.setTimeout(() => {
      loadConversations().catch((error: unknown) => {
        setErrorMessage(error instanceof Error ? error.message : t.loadListFailed);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [userEmail, loadConversations, t.loadListFailed]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setErrorMessage(t.noSupabase);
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
        setErrorMessage(t.confirmEmail);
        return;
      }
      setUserEmail(result.data.user?.email || email.trim());
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : t.authFailed);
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
    setListOpen(false);
  }

  async function sendMessage(event?: FormEvent<HTMLFormElement>, suggestedText?: string) {
    event?.preventDefault();
    const value = (suggestedText ?? input).trim();
    if (!value || busy) return;
    if (!userEmail) {
      setErrorMessage(t.needLogin);
      return;
    }

    setBusy(true);
    setErrorMessage("");
    setInput("");
    const localUserId = crypto.randomUUID();
    const localAssistantId = crypto.randomUUID();
    setMessages((current) => [
      ...current,
      { id: localUserId, role: "user", content: value },
      { id: localAssistantId, role: "assistant", content: "", streaming: true },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message: value, mode }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const result: unknown = await response.json();
        throw new Error(readError(result, t.requestFailed));
      }
      if (!response.body) throw new Error(t.noStream);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let complete = false;
      while (true) {
        const { value: chunk, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(chunk, { stream: true });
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
              const token = payload.text;
              setMessages((current) => current.map((item) =>
                item.id === localAssistantId ? { ...item, content: item.content + token } : item,
              ));
            } else if (eventName === "error") {
              const details = payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string"
                ? payload.message
                : t.answerFailed;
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
        setErrorMessage(error instanceof Error ? error.message : t.requestFailed);
        setMessages((current) => current.filter((item) => item.id !== localAssistantId));
        setInput(value);
      }
    } finally {
      abortRef.current = null;
      if (controller.signal.aborted) {
        setMessages((current) => current.map((item) => item.streaming ? { ...item, streaming: false } : item));
      }
      setBusy(false);
    }
  }

  async function submitRename() {
    if (!renameTarget) return;
    const title = renameValue.trim();
    if (!title || title === renameTarget.title) {
      setRenameTarget(null);
      return;
    }
    try {
      const response = await fetch(`/api/ai/conversations/${renameTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data: unknown = await response.json();
      if (!response.ok) throw new Error(readError(data, t.renameFailed));
      await loadConversations();
      notify(t.renameSaved);
      setRenameTarget(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : t.renameFailed);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      const response = await fetch(`/api/ai/conversations/${deleteTarget.id}`, { method: "DELETE" });
      const data: unknown = await response.json();
      if (!response.ok) throw new Error(readError(data, t.deleteFailed));
      if (conversationId === deleteTarget.id) startNewChat();
      await loadConversations();
      notify(t.deleteDone);
      setDeleteTarget(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : t.deleteFailed);
    }
  }

  async function copyMessage(content: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(content);
      } else {
        const area = document.createElement("textarea");
        area.value = content;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(area);
        if (!ok) throw new Error("copy-failed");
      }
      notify(t.copied);
    } catch {
      setErrorMessage(t.copyFailed);
    }
  }

  const visibleConversations = conversations.filter((conversation) =>
    conversation.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  const activeTitle = conversations.find((conversation) => conversation.id === conversationId)?.title;

  if (!authReady) {
    return (
      <div className="mx-auto w-full max-w-[1500px] space-y-4" aria-busy="true">
        <span className="sr-only">{t.loadingWorkspace}</span>
        <Skeleton className="h-9 w-64 max-w-full" />
        <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
          <Skeleton className="h-[420px]" />
          <Skeleton className="h-[560px]" />
        </div>
      </div>
    );
  }

  if (!userEmail) {
    return (
      <div className="mx-auto max-w-[880px] space-y-6">
        <header>
          <p className="ui-eyebrow">{t.workspace}</p>
          <h1 className="mt-2 text-[26px] font-extrabold tracking-tight sm:text-[30px]" style={{ color: "var(--color-fg)" }}>{t.title}</h1>
          <p className="mt-2 max-w-2xl text-[14px] leading-6" style={{ color: "var(--color-fg-muted)" }}>{t.intro}</p>
        </header>
        <Card className="max-w-lg p-5 sm:p-6">
          <div className="ui-tabs mb-5" role="tablist">
            <button type="button" role="tab" className="ui-tab" aria-selected={authMode === "signIn"} onClick={() => setAuthMode("signIn")}>{t.signIn}</button>
            <button type="button" role="tab" className="ui-tab" aria-selected={authMode === "signUp"} onClick={() => setAuthMode("signUp")}>{t.signUp}</button>
          </div>
          <form onSubmit={handleAuth} className="space-y-4">
            <Input label={t.email} required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
            <Input
              label={t.password}
              required
              type="password"
              autoComplete={authMode === "signIn" ? "current-password" : "new-password"}
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            {errorMessage && (
              <p className="rounded-[10px] border p-3 text-[13px] leading-5" style={{ borderColor: "var(--color-danger)", background: "var(--color-danger-soft)", color: "var(--color-danger)" }} role="alert">
                {errorMessage}
              </p>
            )}
            <Button type="submit" block size="lg" loading={authBusy} disabled={!supabase}>
              {authMode === "signIn" ? t.signInBtn : t.signUpBtn}
            </Button>
            {!supabase && <p className="text-[12px] leading-5" style={{ color: "var(--color-warning)" }}>{t.noSupabase}</p>}
            <p className="text-[12px] leading-5" style={{ color: "var(--color-fg-subtle)" }}>{t.keyNote}</p>
          </form>
        </Card>
      </div>
    );
  }

  const conversationList = (
    <>
      <div className="border-b p-3.5" style={{ borderColor: "var(--color-border)" }}>
        <Button block size="sm" onClick={startNewChat} icon={<MessageSquarePlus size={15} />}>{t.newChat}</Button>
        <div className="mt-2.5">
          <SearchInput label={t.searchChats} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.searchChats} />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {visibleConversations.length === 0 ? (
          <p className="px-3 py-5 text-[12px] leading-5" style={{ color: "var(--color-fg-subtle)" }}>
            {query ? t.noMatch : t.noChats}
          </p>
        ) : visibleConversations.map((conversation) => (
          <div key={conversation.id} className="group relative flex items-center">
            <button
              type="button"
              onClick={() => void loadConversation(conversation.id)}
              className="ui-nav-item min-w-0 flex-1"
              data-active={conversation.id === conversationId}
              style={{ minHeight: 52, flexDirection: "column", alignItems: "flex-start", gap: 2 }}
            >
              <span className="w-full truncate text-[13px] font-semibold">{conversation.title}</span>
              <span className="text-[10px] opacity-70">
                {new Date(conversation.updated_at).toLocaleDateString(isRu ? "ru-RU" : "kk-KZ")}
              </span>
            </button>
            <IconButton
              label={t.chatActions}
              size="sm"
              onClick={() => setMenuId(menuId === conversation.id ? null : conversation.id)}
              aria-expanded={menuId === conversation.id}
            >
              <MoreHorizontal size={16} />
            </IconButton>
            {menuId === conversation.id && (
              <div className="app-dropdown absolute right-2 top-12 z-20 w-44 rounded-[12px] p-1">
                <button
                  type="button"
                  onClick={() => { setRenameTarget(conversation); setRenameValue(conversation.title); setMenuId(null); }}
                  className="ui-nav-item w-full"
                  style={{ minHeight: 38, fontSize: 13 }}
                >
                  <Pencil size={14} aria-hidden /> {t.rename}
                </button>
                <button
                  type="button"
                  onClick={() => { setDeleteTarget(conversation); setMenuId(null); }}
                  className="ui-nav-item w-full"
                  style={{ minHeight: 38, fontSize: 13, color: "var(--color-danger)" }}
                >
                  <Trash2 size={14} aria-hidden /> {t.delete}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="border-t px-4 py-2.5 text-[11px] truncate" style={{ borderColor: "var(--color-border)", color: "var(--color-fg-subtle)" }}>
        {userEmail}
      </div>
    </>
  );

  return (
    <div className="mx-auto w-full max-w-[1500px]">
      {/* Мобильный переключатель списка диалогов */}
      <div className="mb-3 flex items-center gap-2 lg:hidden">
        <Button variant="outline" size="sm" onClick={() => setListOpen(true)} icon={<MessageSquarePlus size={14} />}>
          {t.chats} ({conversations.length})
        </Button>
        <Button size="sm" onClick={startNewChat}>{t.newChat}</Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <Card className="hidden min-h-[260px] flex-col overflow-hidden lg:flex" style={{ maxHeight: "calc(100dvh - 140px)" }}>
          {conversationList}
        </Card>

        <Card className="flex min-h-[560px] flex-col overflow-hidden" style={{ maxHeight: "calc(100dvh - 140px)" }}>
          <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5" style={{ borderColor: "var(--color-border)" }}>
            <div className="flex min-w-0 items-center gap-3">
              <LogoMark size={34} />
              <div className="min-w-0">
                <h1 className="truncate text-[14px] font-bold" style={{ color: "var(--color-fg)" }}>{activeTitle || t.modes.assistant}</h1>
                <p className="text-[11px]" style={{ color: aiConfigured ? "var(--color-success)" : "var(--color-warning)" }}>
                  {aiConfigured ? t.configured : t.notConfigured}
                </p>
              </div>
            </div>
            <div className="w-full sm:w-auto sm:min-w-[190px]">
              <Select value={mode} onChange={(event) => setMode(event.target.value as AiMode)} aria-label={t.mode}>
                {(Object.keys(t.modes) as AiMode[]).map((value) => (
                  <option key={value} value={value}>{t.modes[value]}</option>
                ))}
              </Select>
            </div>
          </header>

          {!aiConfigured && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-[12px] sm:px-5" style={{ borderColor: "var(--color-warning)", background: "var(--color-warning-soft)", color: "var(--color-warning)" }}>
              <span>{t.configNotice}</span>
              <Link href="/settings" className="font-semibold underline underline-offset-2">{t.viewSettings}</Link>
            </div>
          )}

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {pageBusy ? (
              <div className="space-y-3">
                <Skeleton className="h-16 w-3/4" />
                <Skeleton className="ml-auto h-16 w-2/3" />
                <Skeleton className="h-24 w-4/5" />
              </div>
            ) : messages.length === 0 ? (
              <div className="mx-auto max-w-[720px]">
                <EmptyState icon={Sparkles} title={t.emptyTitle} body={t.emptyBody} ornament />
                <div className="grid gap-2 sm:grid-cols-3">
                  {t.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void sendMessage(undefined, suggestion)}
                      disabled={!aiConfigured}
                      className="ui-card ui-card--interactive p-3 text-left text-[12px] leading-5 disabled:cursor-not-allowed disabled:opacity-50"
                      style={{ color: "var(--color-fg-muted)" }}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : messages.map((message) => (
              <article key={message.id} className={`flex gap-2.5 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                {message.role === "assistant" && <LogoMark size={30} className="mt-1 shrink-0" />}
                <div
                  className="max-w-[min(88%,780px)] rounded-[14px] px-4 py-3"
                  style={message.role === "user"
                    ? { background: "var(--color-accent)", color: "var(--color-accent-fg)" }
                    : { background: "var(--color-surface-2)", border: "1px solid var(--color-border)", color: "var(--color-fg)" }}
                >
                  <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide opacity-70">
                    {message.role === "user" ? <><UserRound size={11} aria-hidden /> {t.you}</> : <>{t.assistant}</>}
                  </div>
                  {message.content ? (
                    <div className="whitespace-pre-wrap break-words text-[14px] leading-6">{message.content}</div>
                  ) : message.streaming ? (
                    <span className="inline-flex items-center gap-2 py-1 text-[12px] opacity-70">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                      {t.thinking}
                    </span>
                  ) : null}
                  {message.streaming && message.content && (
                    <span className="ml-1 inline-block h-4 w-1 animate-pulse align-middle" style={{ background: "var(--color-accent)" }} />
                  )}
                  {message.role === "assistant" && message.content && !message.streaming && (
                    <button
                      type="button"
                      onClick={() => void copyMessage(message.content)}
                      className="mt-2 inline-flex min-h-8 items-center gap-1.5 rounded-[8px] px-2 text-[11px] font-semibold transition-colors hover:bg-[var(--color-surface-3)]"
                      style={{ color: "var(--color-fg-subtle)" }}
                    >
                      <Copy size={12} aria-hidden /> {t.copy}
                    </button>
                  )}
                </div>
                {message.role === "user" && (
                  <span className="mt-1 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px]" style={{ background: "var(--color-surface-3)", color: "var(--color-fg-muted)" }}>
                    <UserRound size={15} aria-hidden />
                  </span>
                )}
              </article>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {errorMessage && (
            <div className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-[12px] sm:mx-5" style={{ borderColor: "var(--color-danger)", background: "var(--color-danger-soft)", color: "var(--color-danger)" }} role="alert">
              <span>{errorMessage}</span>
              {!aiConfigured && <Link href="/settings" className="font-semibold underline">{t.viewSettings}</Link>}
            </div>
          )}

          <form onSubmit={(event) => void sendMessage(event)} className="border-t p-3 sm:p-4" style={{ borderColor: "var(--color-border)" }}>
            <div className="rounded-[14px] border transition-colors focus-within:border-[var(--color-accent)]" style={{ borderColor: "var(--color-border-strong)", background: "var(--color-surface)" }}>
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage();
                  }
                }}
                disabled={busy}
                aria-label={t.messageLabel}
                placeholder={t.placeholder}
                rows={2}
                maxLength={8000}
                className="max-h-40 min-h-14 w-full resize-y border-0 bg-transparent px-4 pt-3 text-[14px] leading-6 outline-none disabled:opacity-60"
                style={{ color: "var(--color-fg)" }}
              />
              <div className="flex items-center justify-between gap-3 px-3 pb-2.5">
                <span className="hidden text-[10px] sm:block" style={{ color: "var(--color-fg-subtle)" }}>{t.hint}</span>
                {busy ? (
                  <Button type="button" variant="outline" size="sm" onClick={() => abortRef.current?.abort()} icon={<Square size={12} />}>
                    {t.stop}
                  </Button>
                ) : (
                  <IconButton
                    type="submit"
                    label={t.send}
                    size="sm"
                    disabled={!input.trim() || !aiConfigured}
                    style={input.trim() && aiConfigured
                      ? { background: "var(--color-accent)", color: "var(--color-accent-fg)" }
                      : undefined}
                  >
                    <ArrowUp size={17} />
                  </IconButton>
                )}
              </div>
            </div>
          </form>
        </Card>
      </div>

      {/* Мобильный список диалогов */}
      <Dialog open={listOpen} onClose={() => setListOpen(false)} title={t.chats} closeLabel={common.close} size="md">
        <div className="flex max-h-[60vh] flex-col overflow-hidden rounded-[12px] border" style={{ borderColor: "var(--color-border)" }}>
          {conversationList}
        </div>
      </Dialog>

      {/* Переименование */}
      <Dialog
        open={renameTarget !== null}
        onClose={() => setRenameTarget(null)}
        title={t.rename}
        closeLabel={common.cancel}
        footer={
          <>
            <Button variant="outline" onClick={() => setRenameTarget(null)}>{common.cancel}</Button>
            <Button onClick={() => void submitRename()}>{common.save}</Button>
          </>
        }
      >
        <Input
          label={t.renameTitle}
          value={renameValue}
          onChange={(event) => setRenameValue(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") void submitRename(); }}
          maxLength={120}
        />
      </Dialog>

      {/* Удаление */}
      <Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={t.deleteTitle}
        description={t.deleteBody}
        closeLabel={common.cancel}
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>{common.cancel}</Button>
            <Button variant="danger" onClick={() => void confirmDelete()} icon={<Trash2 size={15} />}>{common.delete}</Button>
          </>
        }
      >
        {deleteTarget && <Badge tone="neutral">{deleteTarget.title}</Badge>}
      </Dialog>
    </div>
  );
}
