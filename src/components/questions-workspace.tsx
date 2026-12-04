"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import QRCode from "qrcode";
import {
  Check,
  ChevronRight,
  CircleHelp,
  Clipboard,
  LoaderCircle,
  LogIn,
  LogOut,
  Play,
  Radio,
  Save,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/components/app-provider";
import SourceMaterialInput from "@/components/source-material-input";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  questionTypes,
  quizDifficulty,
  quizQuestionSchema,
  quizSetupSchema,
  type QuizDocument,
  type QuizQuestion,
} from "@/lib/education";
import type { ProjectSection } from "@/lib/projects";

type SessionSummary = {
  code: string;
  title: string;
  status: "waiting" | "active" | "closed";
  currentQuestionIndex: number;
  questionCount: number;
};

type ParticipantResult = {
  id: string;
  name: string;
  joinedAt: string;
  points: number;
  correctCount: number;
  answeredCount: number;
};

const initialForm = {
  generationMode: "source" as "source" | "topic",
  title: "",
  subject: "",
  grade: "",
  topic: "",
  learningObjective: "",
  questionCount: "8",
  difficulty: "Аралас",
  timeLimitSeconds: "900",
  pointsPerQuestion: "1",
  questionTypes: [...questionTypes],
  sourceText: "",
  sourceName: "",
};

export default function QuestionsWorkspace() {
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const { projects, hydrated, locale, addProject, updateProject, notify } = useApp();
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const existing = useMemo(() => projects.find((project) => project.id === editId), [projects, editId]);
  const [form, setForm] = useState(initialForm);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [savedId, setSavedId] = useState<string | null>(null);
  const documentVersion = useRef<string | undefined>(undefined);
  const loadedEdit = useRef<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"signIn" | "signUp">("signIn");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [liveBusy, setLiveBusy] = useState(false);
  const [session, setSession] = useState<SessionSummary | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [participants, setParticipants] = useState<ParticipantResult[]>([]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (error) notify("Мұғалім аккаунтын тексеру мүмкін болмады.");
      setUserEmail(data.user?.email || null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, authSession) => {
      setUserEmail(authSession?.user.email || null);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, notify]);

  useEffect(() => {
    if (!hydrated || !editId) return;
    if (loadedEdit.current === editId) return;
    if (!existing) {
      notify("Бұл жоба табылмады немесе жойылған.");
      return;
    }
    if (existing.document?.documentType !== "Сұрақтар") {
      notify("Жобада өңдеуге болатын сұрақтар жинағы жоқ.");
      return;
    }
    queueMicrotask(() => {
      loadedEdit.current = editId;
      documentVersion.current = existing.updatedAt;
      setForm({
        ...initialForm,
        generationMode: existing.form.generationMode === "topic" ? "topic" : "source",
        title: existing.document?.documentType === "Сұрақтар" ? existing.document.title : "",
        subject: existing.document?.documentType === "Сұрақтар" ? existing.document.subject : "",
        grade: existing.document?.documentType === "Сұрақтар" ? existing.document.grade : "",
        topic: existing.document?.documentType === "Сұрақтар" ? existing.document.topic : "",
        learningObjective: existing.document?.documentType === "Сұрақтар" ? existing.document.learningObjective : "",
        timeLimitSeconds: existing.document?.documentType === "Сұрақтар" ? String(existing.document.timeLimitSeconds) : "900",
        questionTypes: parseQuestionTypes(existing.form.questionTypes),
        sourceText: existing.form.sourceText || "",
        sourceName: existing.form.sourceName || "",
      });
      if (existing.document?.documentType === "Сұрақтар") setQuestions(existing.document.questions);
      setSavedId(existing.id);
    });
  }, [hydrated, editId, existing, notify]);

  async function refreshSession(code: string) {
    const response = await fetch(`/api/quiz-sessions/${code}`, { cache: "no-store" });
    const result: unknown = await response.json();
    if (!response.ok || !isSessionResult(result)) throw new Error(readError(result, "Сессия нәтижесін алу мүмкін болмады."));
    setSession(result.session);
    setParticipants(result.participants);
  }

  useEffect(() => {
    if (!session?.code || !userEmail) return;
    const timer = window.setInterval(() => {
      refreshSession(session.code).catch(() => notify("Сессия нәтижелері уақытша жаңартылмады."));
    }, 5000);
    return () => window.clearInterval(timer);
  }, [session?.code, userEmail, notify]);

  useEffect(() => {
    if (!supabase || !session?.code) return;
    const channel = supabase
      .channel(`quiz:${session.code}`)
      .on("broadcast", { event: "session_update" }, () => {
        void refreshSession(session.code).catch(() => undefined);
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, session?.code]);

  function changeField(name: keyof typeof initialForm, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function toggleQuestionType(type: (typeof questionTypes)[number]) {
    setForm((current) => ({
      ...current,
      questionTypes: current.questionTypes.includes(type)
        ? current.questionTypes.filter((item) => item !== type)
        : [...current.questionTypes, type],
    }));
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = new AbortController();
    setGenerating(true);
    try {
      const setup = quizSetupSchema.parse(form);
      const response = await fetch("/api/ai/questions", {
        signal: pending.current.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setup }),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(readError(result, "Сұрақтарды құрастыру мүмкін болмады."));
      const generatedResult = result && typeof result === "object" && "questions" in result
        ? quizQuestionSchema.array().safeParse(result.questions)
        : null;
      if (!generatedResult?.success) throw new Error("Сұрақтар жарамсыз құрылымда қайтарылды.");
      const generated = generatedResult.data;
      setQuestions(generated);
      setSavedId(editId && existing ? existing.id : null);
      setSession(null);
      notify(form.generationMode === "source" ? `${generated.length} сұрақ дереккөз дәлелімен құрылды.` : `${generated.length} AI сұрағы дайын. Қолданар алдында тексеріңіз.`);
    } catch (error) {
      if (error && typeof error === "object" && "issues" in error && Array.isArray(error.issues)) {
        notify(typeof error.issues[0]?.message === "string" ? error.issues[0].message : "Форма деректерін тексеріңіз.");
      } else {
        notify(error instanceof Error ? error.message : "Сұрақ құрастыру мүмкін болмады.");
      }
    } finally {
      pending.current = null;
      setGenerating(false);
    }
  }

  function makeDocument(): QuizDocument {
    return {
      documentType: "Сұрақтар",
      title: form.title.trim(),
      subject: form.subject.trim(),
      grade: form.grade.trim(),
      topic: form.topic.trim(),
      learningObjective: form.learningObjective.trim(),
      timeLimitSeconds: Number(form.timeLimitSeconds),
      questions,
    };
  }

  function toSections(items: QuizQuestion[]): ProjectSection[] {
    return items.map((question) => ({
      title: (question.prompt.split("\n").filter(Boolean).at(-1) || question.type).slice(0,200),
      content: [
        question.prompt,
        ...question.options.map((option) => `${option.id}. ${option.text}${question.correctAnswers.includes(option.id) ? " ✓" : ""}`),
        `Дұрыс жауап: ${question.correctAnswers.join(", ")}`,
        `Түсіндірме: ${question.explanation}`,
        `Дереккөз: ${question.evidence}`,
      ].join("\n"),
    }));
  }

  async function save(asCopy = false) {
    if (!questions.length) {
      notify("Алдымен оқу материалынан сұрақ құрастырыңыз.");
      return;
    }
    const doc = makeDocument();
    const savedForm = { ...form, questionTypes: form.questionTypes.join("|") };
    try {
      if (savedId && !asCopy) {
        const confirmed = await updateProject(savedId, { title: doc.title, subject: doc.subject, form: savedForm, sections: toSections(questions), document: doc }, documentVersion.current);
        documentVersion.current = confirmed.updatedAt;
        if (confirmed) {
          notify("Сұрақтар жинағы жобаға сақталды.");
        }
      } else {
        const saved = await addProject({
          title: doc.title,
          subject: doc.subject,
          type: "Сұрақтар",
          form: savedForm,
          sections: toSections(questions),
          document: doc,
        });
        setSavedId(saved.id);
        documentVersion.current = saved.updatedAt;
        notify("Сұрақтар «Менің жобаларым» бөліміне сақталды.");
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "Жинақты сақтау мүмкін болмады.");
    }
  }

  function updateQuestion(index: number, patch: Partial<QuizQuestion>) {
    setQuestions((current) => current.map((question, itemIndex) => itemIndex === index
      ? { ...question, ...patch }
      : question));
  }

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setAuthBusy(true);
    try {
      const result = authMode === "signIn"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
      if (result.error) throw result.error;
      if (authMode === "signUp" && !result.data.session) {
        notify("Аккаунт жасалды. Email-ге келген растау сілтемесін ашыңыз.");
      } else {
        setUserEmail(result.data.user?.email || email);
        notify("Мұғалім аккаунтына сәтті кірдіңіз.");
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "Аккаунтқа кіру мүмкін болмады.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) notify("Аккаунттан шығу мүмкін болмады.");
    else {
      setUserEmail(null);
      setSession(null);
      notify("Аккаунттан шықтыңыз.");
    }
  }

  async function createLiveSession() {
    if (!userEmail || !supabase) {
      notify("Realtime тест ашу үшін Supabase аккаунтына кіріңіз.");
      return;
    }
    if (!questions.length) {
      notify("Алдымен сұрақтар жинағын жасаңыз.");
      return;
    }
    setLiveBusy(true);
    try {
      const response = await fetch("/api/quiz-sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(makeDocument()),
      });
      const result: unknown = await response.json();
      if (!response.ok || !isCreatedSession(result)) throw new Error(readError(result, "Realtime сессиясын ашу мүмкін болмады."));
      const nextSession: SessionSummary = {
        code: result.session.code,
        title: result.session.title,
        status: result.session.status,
        currentQuestionIndex: result.session.current_question_index,
        questionCount: questions.length,
      };
      setSession(nextSession);
      const joinUrl = `${window.location.origin}/join/${nextSession.code}`;
      setQrDataUrl(await QRCode.toDataURL(joinUrl, { width: 240, margin: 2, color: { dark: "#12382b", light: "#ffffff" } }));
      await refreshSession(nextSession.code);
      notify("Realtime тест сессиясы ашылды. Оқушыларды QR арқылы қосыңыз.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Realtime сессиясын ашу мүмкін болмады.");
    } finally {
      setLiveBusy(false);
    }
  }

  async function controlSession(action: "start" | "next" | "close") {
    if (!session) return;
    setLiveBusy(true);
    try {
      const response = await fetch(`/api/quiz-sessions/${session.code}/control`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(readError(result, "Сессияны басқару мүмкін болмады."));
      await refreshSession(session.code);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Сессияны басқару мүмкін болмады.");
    } finally {
      setLiveBusy(false);
    }
  }

  if (!hydrated) return <div className="dashboard-card p-8 text-sm text-slate-500">Жобалар жүктеліп жатыр...</div>;
  const realtimeConfigured = Boolean(
    supabase &&
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  );

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 animate-fade-in">
      <section>
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"><CircleHelp size={14} /> Материалға негізделген сұрақтар</div>
        <h1 className="text-3xl font-extrabold tracking-tight text-navy">Сұрақтар мен жауаптар</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">DOCX/PDF оқу материалынан сұрақ жасаңыз, жауап кілтін өңдеңіз және конфигурацияланған Supabase арқылы оқушыларға нақты уақыттағы тест өткізіңіз.</p>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(350px,0.78fr)_minmax(0,1.22fr)]">
        <form onSubmit={generate} className="dashboard-card space-y-4 p-5 sm:p-6 no-print">
          <div className="grid gap-4 sm:grid-cols-2">
            {textField("title", "Тест атауы", form, changeField)}
            {textField("subject", "Пән", form, changeField)}
            {textField("grade", "Сынып", form, changeField)}
            {textField("topic", "Тақырып", form, changeField)}
            {textField("learningObjective", "Оқу мақсаты", form, changeField, "textarea")}
            <label className="block text-sm font-semibold text-slate-700">Сұрақ саны
              <input required type="number" min={1} max={40} value={form.questionCount} onChange={(event) => changeField("questionCount", event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" />
            </label>
            <label className="block text-sm font-semibold text-slate-700">Қиындық деңгейі
              <select value={form.difficulty} onChange={(event) => changeField("difficulty", event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal">
                {quizDifficulty.map((difficulty) => <option key={difficulty}>{difficulty}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold text-slate-700">Уақыт (секунд)
              <input type="number" min={0} max={3600} value={form.timeLimitSeconds} onChange={(event) => changeField("timeLimitSeconds", event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" />
            </label>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-slate-700">Тапсырма түрлері</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {questionTypes.map((type) => (
                <label key={type} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600">
                  <input type="checkbox" checked={form.questionTypes.includes(type)} onChange={() => toggleQuestionType(type)} className="accent-emerald-700" />
                  {type}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block text-sm font-semibold">{locale === "ru" ? "Режим генерации" : "Генерация режимі"}<select className="ul-input mt-2 w-full" value={form.generationMode} onChange={event => setForm(current => ({ ...current, generationMode: event.target.value === "topic" ? "topic" : "source" }))}><option value="source">{locale === "ru" ? "Строго по материалу" : "Тек оқу материалы бойынша"}</option><option value="topic">{locale === "ru" ? "По теме — AI-черновик" : "Тақырып бойынша — AI жобасы"}</option></select></label>
          {form.generationMode === "source" ? <SourceMaterialInput text={form.sourceText} sourceName={form.sourceName} onTextChange={(value) => changeField("sourceText", value)} onSourceNameChange={(value) => changeField("sourceName", value)} label="Сұрақтарға негіз болатын оқу материалы" /> : <p className="rounded-lg border border-border p-3 text-xs leading-6 text-muted">{locale === "ru" ? "Материал не требуется. Ответы и соответствие программе необходимо проверить учителю." : "Оқу материалы қажет емес. Жауаптар мен бағдарламаға сәйкестікті мұғалім тексеруі керек."}</p>}
          <button type="submit" disabled={generating} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-70">
            {generating ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {generating ? "Сұрақтар құрылып жатыр..." : "Материалдан сұрақ құрастыру"}
          </button>
          <p className="text-center text-[11px] leading-5 text-slate-400">DOCX/PDF мәтінін шығару үшін файл API серверіне өңдеуге жіберіледі; сұрақтар браузерде жасалады. Realtime сессия ашылса, сұрақтар мен жауап кілттері Supabase-та сақталады.</p>
        </form>

        <section className="min-w-0 space-y-5">
          {questions.length === 0 ? (
            <div className="dashboard-card flex min-h-72 flex-col items-center justify-center p-8 text-center">
              <CircleHelp className="mb-4 text-emerald-700" size={32} />
              <h2 className="font-bold text-navy">Сұрақтар осы жерде көрсетіледі</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Сұрақ генераторы нақты оқу материалын қажет етеді. Тақырыпқа қатысы жоқ жалпы сұрақтар автоматты түрде ойдан шығарылмайды.</p>
            </div>
          ) : (
            <>
              <div className="dashboard-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                <div><p className="text-xs font-semibold text-emerald-700">{questions.length} сұрақ · жауап кілті мұғалімге ғана көрінеді</p><h2 className="mt-1 text-base font-bold text-navy">{form.title}</h2></div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void save()} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white"><Save size={14} /> Сақтау</button>
                  <button type="button" onClick={() => navigator.clipboard.writeText(questions.map((question) => `${question.prompt}\nДұрыс жауап: ${question.correctAnswers.join(", ")}`).join("\n\n")).then(() => notify("Сұрақтар көшірілді.")).catch(() => notify("Көшіру мүмкін болмады."))} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600"><Clipboard size={14} /> Көшіру</button>
                </div>
              </div>
              {questions.map((question, index) => (
                <article key={question.id} className="dashboard-card space-y-3 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><span className="rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800">{index + 1}. {question.type}</span><span className="text-slate-400">{question.difficulty} · {question.points} ұпай</span></div>
                  <textarea aria-label={`Сұрақ ${index + 1}`} value={question.prompt} onChange={(event) => updateQuestion(index, { prompt: event.target.value })} rows={3} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm leading-6 text-slate-800" />
                  {question.options.map((option, optionIndex) => (
                    <label key={option.id} className="flex items-start gap-2 text-xs text-slate-600">
                      <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${question.correctAnswers.includes(option.id) ? "bg-emerald-600" : "bg-slate-300"}`} title={question.correctAnswers.includes(option.id) ? "Дұрыс жауап" : undefined} />
                      <textarea aria-label={`${index + 1}-сұрақ ${optionIndex + 1}-нұсқа`} value={option.text} onChange={(event) => updateQuestion(index, { options: question.options.map((item) => item.id === option.id ? { ...item, text: event.target.value } : item) })} rows={Math.min(4, Math.max(1, Math.ceil(option.text.length / 80)))} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs leading-5" />
                      {question.correctAnswers.includes(option.id) && <Check size={14} className="mt-2 shrink-0 text-emerald-700" />}
                    </label>
                  ))}
                  {question.options.length === 0 && (
                    <label className="block text-xs font-semibold text-slate-600">Дұрыс жауап
                      <textarea value={question.correctAnswers.join("\n")} onChange={(event) => updateQuestion(index, { correctAnswers: [event.target.value] })} rows={2} className="mt-1.5 w-full rounded-lg border border-emerald-200 bg-emerald-50/40 px-3 py-2 text-sm font-normal" />
                    </label>
                  )}
                  <details className="rounded-lg bg-slate-50 p-3 text-xs">
                    <summary className="cursor-pointer font-semibold text-slate-600">Мұғалімге: дәлел мен жауапты тексеру</summary>
                    <p className="mt-2 text-slate-700"><b>Жауап кілті:</b> {question.correctAnswers.join(", ")}</p>
                    <p className="mt-1 leading-5 text-slate-600"><b>Түсіндірме:</b> {question.explanation}</p>
                    <p className="mt-1 leading-5 text-slate-500"><b>Дереккөз ({question.sourceName}):</b> {question.evidence}</p>
                  </details>
                </article>
              ))}
              <RealtimePanel
                configured={realtimeConfigured}
                userEmail={userEmail}
                session={session}
                qrDataUrl={qrDataUrl}
                participants={participants}
                authMode={authMode}
                email={email}
                password={password}
                authBusy={authBusy}
                liveBusy={liveBusy}
                setAuthMode={setAuthMode}
                setEmail={setEmail}
                setPassword={setPassword}
                onAuthenticate={authenticate}
                onSignOut={signOut}
                onCreateSession={createLiveSession}
                onControl={controlSession}
              />
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function textField(
  name: "title" | "subject" | "grade" | "topic" | "learningObjective",
  label: string,
  form: typeof initialForm,
  change: (name: keyof typeof initialForm, value: string) => void,
  type: "text" | "textarea" = "text",
) {
  return <label key={name} className="block text-sm font-semibold text-slate-700">{label}<span className="text-rose-500"> *</span>
    {type === "textarea"
      ? <textarea required value={form[name]} onChange={(event) => change(name, event.target.value)} rows={2} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" />
      : <input required value={form[name]} onChange={(event) => change(name, event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" />}
  </label>;
}

function RealtimePanel(props: {
  configured: boolean;
  userEmail: string | null;
  session: SessionSummary | null;
  qrDataUrl: string;
  participants: ParticipantResult[];
  authMode: "signIn" | "signUp";
  email: string;
  password: string;
  authBusy: boolean;
  liveBusy: boolean;
  setAuthMode: (mode: "signIn" | "signUp") => void;
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  onAuthenticate: (event: FormEvent<HTMLFormElement>) => void;
  onSignOut: () => void;
  onCreateSession: () => void;
  onControl: (action: "start" | "next" | "close") => void;
}) {
  if (!props.configured) {
    return <section className="dashboard-card border-amber-200 bg-amber-50/50 p-5">
      <div className="flex items-center gap-2 font-bold text-amber-900"><Radio size={18} /> Realtime тестілеу әзірге өшірулі</div>
      <p className="mt-2 text-sm leading-6 text-amber-900/80">Supabase credentials берілмеген. `.env.local` файлына public URL/anon key және серверге ғана арналған service role key енгізіп, migration іске қосылғаннан кейін QR арқылы тест ашуға болады. Қазір сұрақтар құрастыру, сақтау және алдын ала қарау жұмыс істейді.</p>
    </section>;
  }
  if (!props.userEmail) {
    return <section className="dashboard-card space-y-4 p-5">
      <div><h2 className="font-bold text-navy">Мұғалім аккаунты</h2><p className="mt-1 text-xs leading-5 text-slate-500">Realtime сессияны тек тіркелген мұғалім аша алады. Оқушыға жауап кілті жіберілмейді; тек сервер бағалайды.</p></div>
      <form onSubmit={props.onAuthenticate} className="space-y-3">
        <input required type="email" autoComplete="email" value={props.email} onChange={(event) => props.setEmail(event.target.value)} placeholder="Email" className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm" />
        <input required type="password" minLength={8} autoComplete={props.authMode === "signIn" ? "current-password" : "new-password"} value={props.password} onChange={(event) => props.setPassword(event.target.value)} placeholder="Құпиясөз (кемінде 8 таңба)" className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm" />
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={props.authBusy} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-60"><LogIn size={14} />{props.authBusy ? "Тексеріліп жатыр..." : props.authMode === "signIn" ? "Кіру" : "Тіркелу"}</button>
          <button type="button" onClick={() => props.setAuthMode(props.authMode === "signIn" ? "signUp" : "signIn")} className="text-xs font-semibold text-emerald-800">{props.authMode === "signIn" ? "Жаңа аккаунт ашу" : "Аккаунтқа кіру"}</button>
        </div>
      </form>
    </section>;
  }
  if (!props.session) {
    return <section className="dashboard-card flex flex-wrap items-center justify-between gap-4 p-5">
      <div><h2 className="font-bold text-navy">Realtime тест сессиясы</h2><p className="mt-1 text-xs text-slate-500">Кірген аккаунт: {props.userEmail}. Оқушы атын және жауаптарды сервер тексереді.</p></div>
      <div className="flex gap-2">
        <button type="button" onClick={props.onSignOut} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600"><LogOut size={14} /> Шығу</button>
        <button type="button" onClick={props.onCreateSession} disabled={props.liveBusy} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-60">{props.liveBusy ? <LoaderCircle size={15} className="animate-spin" /> : <Play size={14} />} QR сессия ашу</button>
      </div>
    </section>;
  }
  const joinUrl = typeof window === "undefined" ? "" : `${window.location.origin}/join/${props.session.code}`;
  const statusLabel = { waiting: "Оқушыларды күту", active: "Тест жүріп жатыр", closed: "Тест аяқталды" }[props.session.status];
  return <section className="dashboard-card space-y-5 p-5 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><div className="flex items-center gap-2 text-sm font-bold text-emerald-800"><Radio size={16} /> {statusLabel}</div><h2 className="mt-1 text-lg font-bold text-navy">{props.session.title}</h2><p className="mt-1 text-xs text-slate-500">Сессия коды: <b className="font-mono tracking-widest">{props.session.code}</b> · Қатысушылар: {props.participants.length}</p></div>
      <div className="flex gap-2">
        {props.session.status === "waiting" && <button type="button" onClick={() => props.onControl("start")} disabled={props.liveBusy || props.participants.length === 0} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white disabled:opacity-50"><Play size={14} /> Бастау</button>}
        {props.session.status === "active" && <button type="button" onClick={() => props.onControl("next")} disabled={props.liveBusy} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white disabled:opacity-50">Келесі сұрақ <ChevronRight size={14} /></button>}
        {props.session.status !== "closed" && <button type="button" onClick={() => props.onControl("close")} disabled={props.liveBusy} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2.5 text-xs font-semibold text-rose-700 disabled:opacity-50"><X size={14} /> Аяқтау</button>}
      </div>
    </div>
    <div className="grid gap-5 md:grid-cols-[auto_1fr]">
      <div className="w-fit rounded-xl border border-slate-200 p-3">
        {props.qrDataUrl ? <Image src={props.qrDataUrl} alt="Оқушыны тестке қосатын QR код" width={180} height={180} unoptimized /> : <div className="h-[180px] w-[180px] animate-pulse bg-slate-100" />}
        <a href={joinUrl} className="mt-2 block max-w-[180px] break-all text-center text-[11px] font-semibold text-emerald-800">{joinUrl}</a>
      </div>
      <div>
        <div className="flex items-center gap-2 text-sm font-bold text-slate-700"><Users size={16} /> Қатысушылардың нәтижесі</div>
        <div className="mt-2 max-h-72 space-y-2 overflow-auto">
          {props.participants.length === 0 ? <p className="rounded-lg bg-slate-50 p-4 text-xs text-slate-500">Оқушылар QR кодты сканерлегеннен кейін осы жерде көрінеді.</p> : props.participants.map((participant) => (
            <div key={participant.id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2.5 text-xs">
              <span className="font-semibold text-slate-700">{participant.name}</span>
              <span className="text-slate-500">{participant.correctCount} дұрыс · {participant.points} ұпай</span>
            </div>
          ))}
        </div>
      </div>
    </div>
    <p className="text-[11px] leading-5 text-slate-400">Оқушы экранына дұрыс жауаптар мен түсіндірмелер жіберілмейді. Ұпайды сервер бағалап, тек мұғалімге көрсетеді.</p>
  </section>;
}

function readError(value: unknown, fallback: string) {
  return value && typeof value === "object" && "error" in value && typeof value.error === "string" ? value.error : fallback;
}

function parseQuestionTypes(value: string | undefined) {
  const selected = value?.split("|").filter((item): item is (typeof questionTypes)[number] =>
    questionTypes.includes(item as (typeof questionTypes)[number]),
  );
  return selected?.length ? selected : [...questionTypes];
}

function isCreatedSession(value: unknown): value is { session: { code: string; title: string; status: SessionSummary["status"]; current_question_index: number } } {
  if (!value || typeof value !== "object" || !("session" in value) || !value.session || typeof value.session !== "object") return false;
  const session = value.session;
  return "code" in session && typeof session.code === "string" && "title" in session && typeof session.title === "string" &&
    "status" in session && (session.status === "waiting" || session.status === "active" || session.status === "closed") &&
    "current_question_index" in session && typeof session.current_question_index === "number";
}

function isSessionResult(value: unknown): value is { session: SessionSummary; participants: ParticipantResult[] } {
  if (!value || typeof value !== "object" || !("session" in value) || !("participants" in value) || !Array.isArray(value.participants)) return false;
  const session = value.session;
  return Boolean(session && typeof session === "object" &&
    "code" in session && typeof session.code === "string" &&
    "title" in session && typeof session.title === "string" &&
    "status" in session && (session.status === "waiting" || session.status === "active" || session.status === "closed") &&
    "currentQuestionIndex" in session && typeof session.currentQuestionIndex === "number" &&
    "questionCount" in session && typeof session.questionCount === "number");
}
