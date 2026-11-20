"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { CheckCircle2, LoaderCircle, Radio, Send, Users } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { PublicQuizQuestion } from "@/lib/realtime-quiz";
import { BRAND_NAME } from "@/config/brand";

type SessionStatus = "waiting" | "active" | "closed";
type QuestionResult = { accepted: true };

const publicQuestionTypes = [
  "Бір дұрыс жауап",
  "Бірнеше дұрыс жауап",
  "Дұрыс / бұрыс",
  "Қысқа жауап",
  "Сәйкестендіру",
  "Бос орынды толтыру",
] as const;

export default function StudentQuiz({ code }: { code: string }) {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [name, setName] = useState("");
  const [participantId, setParticipantId] = useState("");
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<SessionStatus | null>(null);
  const [question, setQuestion] = useState<PublicQuizQuestion | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [textAnswer, setTextAnswer] = useState("");
  const [result, setResult] = useState<QuestionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [notice, setNotice] = useState("");
  const [realtimeAvailable, setRealtimeAvailable] = useState(true);

  useEffect(() => {
    let active = true;
    async function restoreParticipant() {
      try {
        const response = await fetch(`/api/quiz-sessions/${code}/join`, { cache: "no-store" });
        if (response.status === 401 || response.status === 404) return;
        const value: unknown = await response.json();
        if (!response.ok || !isJoinStatus(value)) {
          throw new Error(readError(value, "Қатысу сеансын қалпына келтіру мүмкін болмады."));
        }
        if (!active) return;
        setParticipantId(value.participant.id);
        setName(value.participant.display_name);
        setTitle(value.session.title);
        setStatus(value.session.status);
        setQuestion(value.question);
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Қатысу сеансын қалпына келтіру мүмкін болмады.");
      } finally {
        if (active) setRestoring(false);
      }
    }

    void restoreParticipant();
    return () => { active = false; };
  }, [code]);

  useEffect(() => {
    if (!supabase || !participantId) return;
    const channel = supabase
      .channel(`quiz:${code}`)
      .on("broadcast", { event: "session_update" }, (message) => {
        const payload: unknown = message.payload;
        if (!isSessionUpdate(payload)) return;
        setStatus(payload.status);
        setQuestion(payload.question);
        setSelected([]);
        setTextAnswer("");
        setResult(null);
      })
      .subscribe((subscriptionStatus) => {
        if (subscriptionStatus === "CHANNEL_ERROR" || subscriptionStatus === "TIMED_OUT") {
          setRealtimeAvailable(false);
        }
      });
    const timer = window.setInterval(() => {
        fetch(`/api/quiz-sessions/${code}/join`, { cache: "no-store" })
        .then(async (response) => {
          const value: unknown = await response.json();
          if (response.ok && isJoinStatus(value)) {
            setStatus(value.session.status);
            setQuestion(value.question);
          }
        })
        .catch(() => setRealtimeAvailable(false));
    }, 5000);
    return () => {
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [supabase, code, participantId]);

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setNotice("Бұл тестке қосылу үшін Supabase конфигурациясы қажет.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/quiz-sessions/${code}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: name }),
      });
      const value: unknown = await response.json();
      if (!response.ok || !isJoined(value)) throw new Error(readError(value, "Сессияға қосылу мүмкін болмады."));
      setParticipantId(value.participant.id);
      setTitle(value.session.title);
      setStatus(value.session.status);
      setQuestion(value.question);
      setRealtimeAvailable(value.realtimeAvailable);
      if (!value.realtimeAvailable) setNotice("Realtime байланысы қолжетімсіз. Бет әр 5 секунд сайын жаңарып тұрады.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Сессияға қосылу мүмкін болмады.");
    } finally {
      setBusy(false);
    }
  }

  async function submitAnswer() {
    if (!question || !participantId) return;
    const responseValue = question.type === "Қысқа жауап" || question.type === "Бос орынды толтыру"
      ? [textAnswer.trim()]
      : selected;
    if (!responseValue.length || !responseValue[0]) {
      setNotice("Жауабыңызды таңдаңыз немесе енгізіңіз.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/quiz-sessions/${code}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: question.id, response: responseValue }),
      });
      const value: unknown = await response.json();
      if (!response.ok || !isQuestionResult(value)) throw new Error(readError(value, "Жауапты жіберу мүмкін болмады."));
      setResult(value);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Жауапты жіберу мүмкін болмады.");
    } finally {
      setBusy(false);
    }
  }

  function toggleOption(id: string) {
    setSelected((current) => question?.type === "Бірнеше дұрыс жауап"
      ? current.includes(id) ? current.filter((value) => value !== id) : [...current, id]
      : current.includes(id) ? [] : [id]);
  }

  if (!participantId && restoring) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center px-4 py-10">
        <div className="dashboard-card flex w-full items-center justify-center gap-3 p-8 text-sm text-slate-500">
          <LoaderCircle size={18} className="animate-spin" /> Қатысу сеансы тексеріліп жатыр...
        </div>
      </main>
    );
  }

  if (!participantId) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center px-4 py-10">
        <form onSubmit={join} className="dashboard-card w-full space-y-5 p-6 sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><Radio size={27} /></div>
          <div className="text-center"><h1 className="text-xl font-bold text-navy">Тестке қосылу</h1><p className="mt-1 text-sm text-slate-500">Сессия коды: <b className="font-mono tracking-widest">{code}</b></p></div>
          <label className="block text-sm font-semibold text-slate-700">Атыңыз
            <input autoComplete="name" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Аты-жөніңізді жазыңыз" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm" />
          </label>
          {notice && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{notice}</p>}
          <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 font-bold text-white disabled:opacity-60">{busy ? <LoaderCircle size={16} className="animate-spin" /> : <Users size={16} />} Тестке кіру</button>
          <p className="text-center text-[11px] leading-5 text-slate-400">Оқушының аты мен жауаптары мұғалімнің сессия нәтижесіне жіберіледі.</p>
        </form>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-6 sm:py-10">
      <header className="mb-6 flex items-center justify-between gap-3">
        <div><p className="text-xs font-semibold text-emerald-700">{BRAND_NAME} · ОҚУШЫ</p><h1 className="mt-1 text-xl font-extrabold text-navy">{title}</h1><p className="mt-1 text-xs text-slate-500">{name} · {code}</p></div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"><Radio size={13} /> {realtimeAvailable ? "Realtime қосулы" : "Автоматты жаңарту"}</span>
      </header>
      {notice && <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{notice}</p>}
      {status === "waiting" && <div className="dashboard-card p-8 text-center"><LoaderCircle size={24} className="mx-auto animate-spin text-emerald-700" /><h2 className="mt-4 font-bold text-navy">Мұғалім тестті бастауын күтіңіз</h2><p className="mt-2 text-sm text-slate-500">Сұрақ басталғанда экран автоматты түрде жаңарна.</p></div>}
      {status === "closed" && <div className="dashboard-card p-8 text-center"><CheckCircle2 size={30} className="mx-auto text-emerald-700" /><h2 className="mt-4 font-bold text-navy">Тест аяқталды</h2><p className="mt-2 text-sm text-slate-500">Жауаптарыңыз мұғалімге жіберілді.</p></div>}
      {status === "active" && question && (
        <article className="dashboard-card space-y-5 p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">{question.type}</span><span className="text-xs text-slate-500">{question.difficulty}</span></div>
          <p className="whitespace-pre-line text-base font-semibold leading-7 text-slate-800">{question.prompt}</p>
          {question.type === "Қысқа жауап" || question.type === "Бос орынды толтыру" ? (
            <textarea disabled={!!result} value={textAnswer} onChange={(event) => setTextAnswer(event.target.value)} rows={3} placeholder="Жауабыңызды жазыңыз" className="w-full rounded-xl border border-slate-200 p-3 text-sm disabled:bg-slate-50" />
          ) : question.type === "Сәйкестендіру" ? (
            <div className="space-y-3">
              {question.options.filter((option) => option.id.startsWith("L")).map((left) => (
                <label key={left.id} className="grid gap-2 text-sm sm:grid-cols-2 sm:items-center"><span className="text-slate-700">{left.text}</span>
                  <select disabled={!!result} value={selected.find((answer) => answer.startsWith(`${left.id}–`))?.split("–")[1] || ""} onChange={(event) => setSelected((current) => [...current.filter((answer) => !answer.startsWith(`${left.id}–`)), `${left.id}–${event.target.value}`])} className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm">
                    <option value="">Жалғасын таңдаңыз</option>
                    {question.options.filter((option) => option.id.startsWith("R")).map((right) => <option key={right.id} value={right.id}>{right.text}</option>)}
                  </select>
                </label>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {question.options.map((option) => (
                <label key={option.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition ${selected.includes(option.id) ? "border-emerald-500 bg-emerald-50" : "border-slate-200 hover:bg-slate-50"} ${result ? "cursor-default" : ""}`}>
                  <input type={question.type === "Бірнеше дұрыс жауап" ? "checkbox" : "radio"} name={`answer-${question.id}`} checked={selected.includes(option.id)} disabled={!!result} onChange={() => toggleOption(option.id)} className="mt-0.5 accent-emerald-700" />
                  <span>{option.text}</span>
                </label>
              ))}
            </div>
          )}
          {result && <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
            <p className="font-bold">Жауабыңыз қабылданды.</p>
            <p className="mt-1 leading-6">Нәтиже мен жауап кілті тест аяқталған соң мұғалімге қолжетімді болады.</p>
          </div>}
          <button type="button" disabled={busy || !!result} onClick={submitAnswer} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{busy ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={15} />} Жауапты жіберу</button>
          {!result && <p className="text-xs text-slate-400">Дұрыс жауаптар тест барысында көрсетілмейді.</p>}
        </article>
      )}
      {status === "active" && !question && <div className="dashboard-card p-8 text-center text-sm text-slate-500">Келесі сұрақ күтілуде...</div>}
    </main>
  );
}

function readError(value: unknown, fallback: string) {
  return value && typeof value === "object" && "error" in value && typeof value.error === "string" ? value.error : fallback;
}

function isQuestionType(value: unknown): value is PublicQuizQuestion["type"] {
  return typeof value === "string" && publicQuestionTypes.includes(value as (typeof publicQuestionTypes)[number]);
}

function isPublicQuestion(value: unknown): value is PublicQuizQuestion {
  return Boolean(value && typeof value === "object" &&
    "id" in value && typeof value.id === "string" &&
    "type" in value && isQuestionType(value.type) &&
    "prompt" in value && typeof value.prompt === "string" &&
    "options" in value && Array.isArray(value.options) &&
    "difficulty" in value && typeof value.difficulty === "string" &&
    "points" in value && typeof value.points === "number");
}

function isSessionUpdate(value: unknown): value is { status: SessionStatus; question: PublicQuizQuestion | null } {
  return Boolean(value && typeof value === "object" &&
    "status" in value && (value.status === "waiting" || value.status === "active" || value.status === "closed") &&
    "question" in value && (value.question === null || isPublicQuestion(value.question)));
}

function isJoined(value: unknown): value is {
  participant: { id: string };
  session: { title: string; status: SessionStatus };
  question: PublicQuizQuestion | null;
  realtimeAvailable: boolean;
} {
  return Boolean(value && typeof value === "object" &&
    "participant" in value && value.participant && typeof value.participant === "object" &&
    "id" in value.participant && typeof value.participant.id === "string" &&
    "session" in value && value.session && typeof value.session === "object" &&
    "title" in value.session && typeof value.session.title === "string" &&
    "status" in value.session && (value.session.status === "waiting" || value.session.status === "active" || value.session.status === "closed") &&
    "question" in value && (value.question === null || isPublicQuestion(value.question)) &&
    "realtimeAvailable" in value && typeof value.realtimeAvailable === "boolean");
}

function isJoinStatus(value: unknown): value is {
  participant: { id: string; display_name: string };
  session: { title: string; status: SessionStatus };
  question: PublicQuizQuestion | null;
} {
  return Boolean(value && typeof value === "object" &&
    "participant" in value && value.participant && typeof value.participant === "object" &&
    "id" in value.participant && typeof value.participant.id === "string" &&
    "display_name" in value.participant && typeof value.participant.display_name === "string" &&
    "session" in value && value.session && typeof value.session === "object" &&
    "title" in value.session && typeof value.session.title === "string" &&
    "status" in value.session && (value.session.status === "waiting" || value.session.status === "active" || value.session.status === "closed") &&
    "question" in value && (value.question === null || isPublicQuestion(value.question)));
}

function isQuestionResult(value: unknown): value is QuestionResult {
  return Boolean(value && typeof value === "object" &&
    "accepted" in value && value.accepted === true &&
    !("correct" in value) &&
    !("points" in value) &&
    !("correctAnswers" in value) &&
    !("explanation" in value));
}
