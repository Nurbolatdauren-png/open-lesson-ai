"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LifeBuoy, LoaderCircle, MessageSquare, Plus, Send, ShieldCheck } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";

type Conversation = {
  id: string;
  user_id: string;
  subject: string;
  status: "open" | "closed";
  created_at: string;
  updated_at: string;
  user_name: string;
  unread_count: number;
  latest_message: SupportMessage | null;
};
type SupportMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

function isConversationList(value: unknown): value is { conversations: Conversation[] } {
  return !!value && typeof value === "object" && "conversations" in value && Array.isArray(value.conversations);
}
function isConversationResult(value: unknown): value is { conversation: Omit<Conversation, "latest_message" | "unread_count" | "user_name">; messages: SupportMessage[] } {
  return !!value && typeof value === "object" && "conversation" in value && "messages" in value && Array.isArray(value.messages);
}
function readError(value: unknown, fallback: string) {
  return value && typeof value === "object" && "error" in value && typeof value.error === "string" ? value.error : fallback;
}

function SupportContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, notify } = useApp();
  const text = translations[locale].support;
  const requestedConversation = searchParams.get("conversation");
  const requestedCompose = searchParams.get("compose");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    requestedCompose === "feedback" || requestedCompose === "developer" ? null : requestedConversation,
  );
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [userId, setUserId] = useState("");
  const [subject, setSubject] = useState(() =>
    requestedCompose === "feedback" ? (locale === "ru" ? "Обратная связь" : "Кері байланыс") :
      requestedCompose === "developer" ? (locale === "ru" ? "Связаться с разработчиком" : "Әзірлеушімен байланысу") : "",
  );
  const [body, setBody] = useState("");
  const [newBody, setNewBody] = useState("");
  const [compose, setCompose] = useState(requestedCompose === "feedback" || requestedCompose === "developer");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const localeTag = locale === "ru" ? "ru-RU" : "kk-KZ";

  const loadConversations = useCallback(async () => {
    const response = await fetch("/api/support/conversations", { cache: "no-store" });
    const result: unknown = await response.json();
    if (!response.ok || !isConversationList(result)) {
      throw new Error(readError(result, text.loadRequestsError));
    }
    setConversations(result.conversations);
    return result.conversations;
  }, [text.loadRequestsError]);

  const loadMessages = useCallback(async (id: string) => {
    const response = await fetch(`/api/support/conversations/${encodeURIComponent(id)}`, { cache: "no-store" });
    const result: unknown = await response.json();
    if (!response.ok || !isConversationResult(result)) {
      throw new Error(readError(result, text.loadMessagesError));
    }
    setMessages(result.messages);
  }, [text.loadMessagesError]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetch("/api/account", { cache: "no-store" })
        .then(async (response) => {
          const result: unknown = await response.json();
          if (response.ok && result && typeof result === "object" && "profile" in result &&
            result.profile && typeof result.profile === "object" && "id" in result.profile &&
            typeof result.profile.id === "string") setUserId(result.profile.id);
        })
        .catch(() => undefined);
      void loadConversations()
        .then((items) => {
          const initial = requestedCompose === "feedback" || requestedCompose === "developer"
            ? null
            : requestedConversation && items.some((item) => item.id === requestedConversation)
              ? requestedConversation
              : items[0]?.id || null;
          setSelectedId((current) => current && items.some((item) => item.id === current) ? current : initial);
          setLoadingList(false);
        })
        .catch((error: unknown) => {
          notify(error instanceof Error ? error.message : text.loadRequestsError);
          setLoadingList(false);
        });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadConversations, notify, requestedCompose, requestedConversation, text.loadRequestsError]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!selectedId) {
        setMessages([]);
        return;
      }
      setLoadingMessages(true);
      void loadMessages(selectedId)
        .catch((error: unknown) => notify(error instanceof Error ? error.message : text.loadMessagesError))
        .finally(() => setLoadingMessages(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [selectedId, loadMessages, notify, text.loadMessagesError]);

  useEffect(() => {
    if (!selectedId) return;
    const timer = window.setInterval(() => {
      void loadMessages(selectedId).catch(() => undefined);
      void loadConversations().catch(() => undefined);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [selectedId, loadMessages, loadConversations]);

  const selected = useMemo(() => conversations.find((item) => item.id === selectedId) || null, [conversations, selectedId]);

  async function submitNew(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    try {
      const response = await fetch("/api/support/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, body }),
      });
      const result: unknown = await response.json();
      if (!response.ok || !result || typeof result !== "object" || !("conversationId" in result) || typeof result.conversationId !== "string") {
        throw new Error(readError(result, text.sendRequestError));
      }
      const id = result.conversationId;
      setCompose(false);
      setSubject("");
      setBody("");
      setSelectedId(id);
      router.replace(`/support?conversation=${encodeURIComponent(id)}`);
      await loadConversations();
      await loadMessages(id);
      notify(text.sentNotice);
    } catch (error) {
      notify(error instanceof Error ? error.message : text.sendRequestError);
    } finally {
      setSending(false);
    }
  }

  async function submitReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId || !newBody.trim()) return;
    setSending(true);
    try {
      const response = await fetch(`/api/support/conversations/${encodeURIComponent(selectedId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: newBody }),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(readError(result, text.sendMessageError));
      setNewBody("");
      await loadMessages(selectedId);
      await loadConversations();
      notify(text.replyNotice);
    } catch (error) {
      notify(error instanceof Error ? error.message : text.sendMessageError);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1450px] space-y-7 animate-fade-in">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="mb-3 inline-flex items-center gap-2 rounded-full border border-purple-100 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700"><LifeBuoy size={14} /> {text.badge}</p><h1 className="text-3xl font-extrabold tracking-tight text-navy">{text.title}</h1><p className="mt-2 text-sm text-slate-500">{text.description}</p></div>
        <button type="button" onClick={() => { setCompose(true); setSelectedId(null); }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#244B36] px-4 py-3 text-sm font-bold text-white hover:bg-[#1A3928]"><Plus size={16} /> {text.newRequest}</button>
      </section>

      <section className="dashboard-card grid min-h-[560px] overflow-hidden lg:grid-cols-[340px_1fr]">
        <aside className="border-b border-slate-100 lg:border-b-0 lg:border-r">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-navy">{text.myRequests}</h2><p className="mt-1 text-xs text-slate-400">{conversations.length} {text.requestCount}</p></div>
          <div className="max-h-[520px] overflow-y-auto p-2">
            {loadingList ? <div className="flex justify-center p-8 text-slate-400"><LoaderCircle size={19} className="animate-spin" /></div> : conversations.length ? conversations.map((item) => <button key={item.id} type="button" onClick={() => { setCompose(false); setSelectedId(item.id); router.replace(`/support?conversation=${encodeURIComponent(item.id)}`); }} className={`mb-1 w-full rounded-xl p-3 text-left transition ${selectedId === item.id ? "bg-[#EDF1E9]" : "hover:bg-slate-50"}`}><div className="flex items-start justify-between gap-2"><span className="line-clamp-1 text-sm font-bold text-navy">{item.subject}</span>{item.unread_count > 0 && <span className="min-w-5 rounded-full bg-[#244B36] px-1.5 py-0.5 text-center text-[10px] font-bold text-white">{item.unread_count}</span>}</div><p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{item.latest_message?.body || text.noMessage}</p><div className="mt-2 flex items-center justify-between"><span className="text-[10px] text-slate-400">{new Date(item.updated_at).toLocaleDateString(localeTag)}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.status === "open" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{item.status === "open" ? text.open : text.closed}</span></div></button>) : <div className="p-6 text-center"><MessageSquare size={22} className="mx-auto text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-600">{text.noRequests}</p><p className="mt-1 text-xs text-slate-400">{text.noRequestsHint}</p></div>}
          </div>
        </aside>

        <div className="flex min-h-[560px] flex-col">
          {compose ? <form onSubmit={submitNew} className="flex flex-1 flex-col p-5 sm:p-7"><h2 className="text-lg font-bold text-navy">{text.newSupportRequest}</h2><label className="mt-5"><span className="mb-2 block text-sm font-semibold text-slate-700">{text.subject}</span><input required maxLength={160} value={subject} onChange={(event) => setSubject(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-[#78866A] focus:bg-white" placeholder={text.subjectPlaceholder} /></label><label className="mt-4 flex flex-1 flex-col"><span className="mb-2 block text-sm font-semibold text-slate-700">{text.message}</span><textarea required maxLength={10000} value={body} onChange={(event) => setBody(event.target.value)} className="min-h-48 flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-6 outline-none focus:border-[#78866A] focus:bg-white" placeholder={text.messagePlaceholder} /></label><button type="submit" disabled={sending} className="mt-4 inline-flex h-11 items-center justify-center gap-2 self-start rounded-xl bg-[#244B36] px-5 text-sm font-bold text-white hover:bg-[#1A3928] disabled:opacity-60">{sending ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />} {text.send}</button></form>
            : selected ? <>
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-7"><div><h2 className="font-bold text-navy">{selected.subject}</h2><p className="mt-1 text-xs text-slate-400">{selected.status === "open" ? text.queryOpen : text.queryClosed}</p></div><ShieldCheck size={19} className="text-[#78866A]" /></div>
              <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-7">
                {loadingMessages && !messages.length ? <div className="flex justify-center p-8 text-slate-400"><LoaderCircle size={19} className="animate-spin" /></div> : messages.map((message) => {
                  const mine = message.sender_id === userId;
                  return <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}><article className={`max-w-[85%] rounded-2xl px-4 py-3 ${mine ? "bg-[#244B36] text-white" : "bg-slate-100 text-slate-800"}`}><p className="mb-1 text-[10px] font-semibold opacity-70">{mine ? text.you : text.team}</p><p className="whitespace-pre-wrap text-sm leading-6">{message.body}</p><p className="mt-2 text-right text-[10px] opacity-60">{new Date(message.created_at).toLocaleString(localeTag)}{mine ? ` · ${message.read_at ? text.read : text.delivered}` : ""}</p></article></div>;
                })}
              </div>
              {selected.status === "open" ? <form onSubmit={submitReply} className="flex gap-2 border-t border-slate-100 p-4 sm:p-5"><textarea required maxLength={10000} value={newBody} onChange={(event) => setNewBody(event.target.value)} rows={2} className="min-h-11 flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#78866A] focus:bg-white" placeholder={text.messagePlaceholder} /><button type="submit" disabled={sending || !newBody.trim()} aria-label={text.send} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#244B36] text-white hover:bg-[#1A3928] disabled:opacity-50">{sending ? <LoaderCircle size={17} className="animate-spin" /> : <Send size={17} />}</button></form> : <p className="border-t border-slate-100 p-4 text-center text-xs text-slate-400">{text.closedHint}</p>}
            </> : <div className="flex flex-1 flex-col items-center justify-center p-8 text-center"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EDF1E9] text-[#244B36]"><LifeBuoy size={25} /></div><h2 className="mt-4 font-bold text-navy">{text.chooseConversation}</h2><p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">{text.chooseConversationHint}</p></div>}
        </div>
      </section>
      <p className="text-center text-xs text-slate-400">{text.pollingHint}</p>
    </div>
  );
}

export default function SupportPage() {
  return <Suspense fallback={<div className="dashboard-card p-8 text-sm text-slate-500">{translations.kk.support.loading}</div>}><SupportContent /></Suspense>;
}
