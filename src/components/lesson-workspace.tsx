"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { CalendarDays, Clock3, Save, Sparkles, Undo2, Redo2, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import DocumentViewer from "@/components/document-viewer";
import SourceMaterialInput from "@/components/source-material-input";
import {
  lessonFormSchema,
  lessonPlanDocumentSchema,
  openLessonFormSchema,
  openLessonDocumentSchema,
  openLessonFormats,
  type LessonPlanDocument,
  type OpenLessonDocument,
} from "@/lib/education";
import type { ProjectSection } from "@/lib/projects";

type LessonDocument = LessonPlanDocument | OpenLessonDocument;
type WorkspaceRoute = "planner" | "open-lesson";

export default function LessonWorkspace({ route }: { route: WorkspaceRoute }) {
  const isOpenLesson = route === "open-lesson";
  const title = isOpenLesson ? "Ашық сабақ жасау" : "ҚМЖ жасау";
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const { projects, hydrated, teacherName, locale, addProject, updateProject, notify } = useApp();
  const placeholderImageAlt = isOpenLesson
    ? (locale === "ru" ? "Учитель проводит открытый урок в современном классе" : "Мұғалім заманауи сыныпта ашық сабақ өткізіп жатыр")
    : (locale === "ru" ? "Рабочее место учителя для планирования урока" : "Сабақ жоспарын дайындап отырған мұғалімнің жұмыс орны");
  const existing = useMemo(() => projects.find((project) => project.id === editId), [projects, editId]);
  const [form, setForm] = useState<Record<string, string>>(() => ({ ...initialForm(teacherName, isOpenLesson), topic: searchParams.get("topic")?.slice(0, 180) || "" }));
  const [document, setDocument] = useState<LessonDocument | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const documentVersion = useRef<string | undefined>(undefined);
  const loadedEdit = useRef<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState("");
  const pending = useRef<AbortController | null>(null);
  const [past, setPast] = useState<LessonDocument[]>([]);
  const [future, setFuture] = useState<LessonDocument[]>([]);
  useEffect(() => () => pending.current?.abort(), []);

  useEffect(() => {
    if (!hydrated) return;
    if (!editId) return;
    if (loadedEdit.current === editId) return;
    if (!existing) {
      notify("Бұл жоба табылмады немесе жойылған.");
      return;
    }
    if (existing.type !== (isOpenLesson ? "Ашық сабақ" : "ҚМЖ")) {
      notify("Жоба осы жұмыс кеңістігінде ашылмайды.");
      return;
    }
    queueMicrotask(() => {
      loadedEdit.current = editId;
      documentVersion.current = existing.updatedAt;
      setForm({ ...initialForm(teacherName, isOpenLesson), ...existing.form });
      setDocument(
        existing.document?.documentType === (isOpenLesson ? "Ашық сабақ" : "ҚМЖ")
          ? existing.document as LessonDocument
          : null,
      );
      setSavedId(existing.id);
    });
  }, [hydrated, editId, existing, isOpenLesson, teacherName, notify]);

  const stageMinutes = document?.stages.reduce((sum, stage) => sum + stage.minutes, 0) || 0;
  const timeMatches = document !== null && stageMinutes === document.duration;

  function changeField(name: string, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = new AbortController();
    setGenerating(true);
    setGenerationError("");
    try {
      if (isOpenLesson) openLessonFormSchema.parse(form);
      else lessonFormSchema.parse(form);
      const response = await fetch("/api/ai/lesson-plan", {
        signal: pending.current.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: isOpenLesson ? "Ашық сабақ" : "ҚМЖ", form }),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        const message = data && typeof data === "object" && "error" in data && typeof data.error === "string"
          ? data.error
          : "AI сұрауын орындау мүмкін болмады.";
        throw new Error(message);
      }
      if (!data || typeof data !== "object" || !("document" in data)) {
        throw new Error("AI жауабы жарамсыз құрылымда қайтарылды.");
      }
      const result = isOpenLesson
        ? openLessonDocumentSchema.parse(data.document)
        : lessonPlanDocumentSchema.parse(data.document);
      setDocument(result);
      setPast([]);
      setFuture([]);
      setSavedId(editId && existing ? existing.id : null);
      notify("UstazLab жоспарды дайындады. Өңдеп, жобаңызға сақтаңыз.");
    } catch (error) {
      const message = error && typeof error === "object" && "issues" in error && Array.isArray(error.issues)
        ? error.issues[0]?.message
        : error instanceof Error ? error.message : null;
      const errorMessage = typeof message === "string" ? message : "Жоспар құру кезінде қате пайда болды.";
      setGenerationError(errorMessage);
      notify(errorMessage);
    } finally {
      pending.current = null;
      setGenerating(false);
    }
  }

  function updateStage(index: number, field: "title" | "teacherAction" | "studentAction" | "assessment" | "resources" | "minutes", value: string) {
    remember();
    setDocument((current) => current ? {
      ...current,
      stages: current.stages.map((stage, stageIndex) => stageIndex === index
        ? { ...stage, [field]: field === "minutes" ? Number(value) : value }
        : stage),
    } : current);
  }

  function remember() {
    if (document) setPast(current => [...current, document].slice(-50));
    setFuture([]);
  }
  function undo() {
    const previous = past.at(-1);
    if (!previous || !document) return;
    setFuture(current => [document, ...current]);
    setPast(current => current.slice(0, -1));
    setDocument(previous);
  }
  function redo() {
    if (!future[0] || !document) return;
    setPast(current => [...current, document]);
    setDocument(future[0]);
    setFuture(current => current.slice(1));
  }

  async function save(asCopy = false) {
    if (!document) {
      notify("Алдымен жоспар құрыңыз.");
      return;
    }
    if (stageMinutes !== document.duration) {
      notify(`Кезеңдердің уақыты ${stageMinutes} минут. Жалпы ұзақтығы ${document.duration} минут болуы керек.`);
      return;
    }
    const validated = document.documentType === "ҚМЖ" ? lessonPlanDocumentSchema.safeParse(document) : openLessonDocumentSchema.safeParse(document);
    if (!validated.success) {
      notify(locale === "ru" ? "Заполните все поля этапов и укажите корректное время." : "Кезең өрістерін толтырып, уақытты дұрыс көрсетіңіз.");
      return;
    }
    const sections: ProjectSection[] = document.stages.map((stage) => ({
      title: `${stage.title} (${stage.minutes} мин)`,
      content: `Мұғалім: ${stage.teacherAction}\nОқушы: ${stage.studentAction}\nБағалау: ${stage.assessment}\nРесурстар: ${stage.resources}`,
    }));
    try {
      if (savedId && !asCopy) {
        const confirmed = await updateProject(savedId, { title: document.title, subject: document.subject, form: { ...form }, sections, document }, documentVersion.current);
        documentVersion.current = confirmed.updatedAt;
        if (confirmed) {
          notify("Өзгерістер жобаға сақталды.");
        }
      } else {
        const saved = await addProject({
          title: document.title,
          subject: document.subject,
          type: document.documentType,
          form: { ...form },
          sections,
          document,
        });
        setSavedId(saved.id);
        documentVersion.current = saved.updatedAt;
        notify("Жоспар «Менің жобаларым» бөліміне сақталды.");
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "Жобаны сақтау мүмкін болмады.");
    }
  }

  function field(name: string, label: string, options?: { type?: string; required?: boolean; placeholder?: string; rows?: number }) {
    const shared = {
      required: options?.required !== false,
      value: form[name] || "",
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => changeField(name, event.target.value),
      placeholder: options?.placeholder || label,
      className: "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100",
    };
    return (
      <label key={name} className="block">
        <span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}{shared.required && <span className="text-rose-500"> *</span>}</span>
        {options?.rows
          ? <textarea {...shared} rows={options.rows} />
          : <input {...shared} type={options?.type || "text"} />}
      </label>
    );
  }

  if (!hydrated) return <div className="dashboard-card p-8 text-sm text-slate-500">Жобалар жүктеліп жатыр...</div>;

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 animate-fade-in">
      <section>
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
          <Sparkles size={14} /> Әдістемелік жоспар құрастыру
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-navy">{title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
          Жоспар UstazLab арқылы сабақ мәліметтері мен қосылған дереккөзге сүйеніп құрылады. Дайын материалды өңдеп, DOCX немесе PDF түрінде сақтаңыз.
        </p>
      </section>

      <div className="grid items-start gap-6 2xl:grid-cols-[minmax(350px,0.78fr)_minmax(0,1.22fr)]">
        <form onSubmit={generate} className="dashboard-card space-y-5 p-5 sm:p-7 no-print">
          <div className="grid gap-4 sm:grid-cols-2">
            {field("subject", "Пән", { placeholder: "Мысалы: Қазақстан тарихы" })}
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-slate-700">Білім деңгейі</span>
              <select
                value={form.educationType || "school"}
                onChange={(event) => {
                  changeField("educationType", event.target.value);
                  changeField("grade", "");
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
              >
                <option value="school">Мектеп оқушысы</option>
                <option value="college">Колледж студенті</option>
                <option value="university">Университет студенті</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-slate-700">{form.educationType === "school" ? "Сынып" : "Курс"}</span>
              <select
                required
                value={form.grade || ""}
                onChange={(event) => changeField("grade", event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
              >
                <option value="" disabled>Таңдаңыз</option>
                {Array.from({ length: form.educationType === "school" ? 11 : 4 }, (_, index) => String(index + 1)).map((year) => (
                  <option key={year} value={year}>{locale === "ru" ? `${year}-й ${form.educationType === "school" ? "класс" : "курс"}` : form.educationType === "school" ? `${year}-сынып` : `${year}-курс`}</option>
                ))}
              </select>
            </label>
            {field("topic", "Сабақ тақырыбы")}
            {field("section", "Бөлім")}
            {field("learningObjective", "Оқу мақсаты", { rows: 2 })}
            {field("lessonObjective", "Сабақ мақсаты", { rows: 2 })}
            {field("teacher", "Педагогтің аты-жөні", { placeholder: teacherName })}
            {field("date", "Күні", { type: "date" })}
            {field("duration", "Сабақ ұзақтығы (мин)", { type: "number" })}
            {field("studentCount", "Оқушы саны", { type: "number" })}
          </div>

          {isOpenLesson && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">Ашық сабақ форматы</span>
                <select value={form.format || openLessonFormats[1]} onChange={(event) => changeField("format", event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none">
                  {openLessonFormats.map((format) => <option key={format}>{format}</option>)}
                </select>
              </label>
              {field("technologies", "Оқыту технологиялары", { placeholder: "Мысалы: зерттеу, кері байланыс" })}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {field("teachingMethods", "Оқыту әдістері", { required: false, placeholder: "Сұрақ-жауап, жұптық талдау" })}
            {field("assessmentMethods", "Бағалау әдістері", { required: false, placeholder: "Дескриптор, өзара бағалау" })}
            {field("studentLevel", "Оқушы деңгейіне бейімдеу", { required: false, placeholder: "Қолдау және күрделендіру" })}
            {field("specialNeeds", "ЕБҚ бейімдеуі", { required: false, placeholder: "Қажет болған жағдайда" })}
            {field("resources", "Ресурстар", { required: false, placeholder: "Оқулық, карточка, тақта" })}
          </div>

          <SourceMaterialInput
            text={form.sourceText || ""}
            sourceName={form.sourceName || ""}
            onTextChange={(value) => changeField("sourceText", value)}
            onSourceNameChange={(value) => changeField("sourceName", value)}
          />

          {field("comment", "Қосымша ақпарат", { required: false, rows: 3 })}
          <button type="submit" disabled={generating} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-900/10 transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-70">
            <Sparkles size={17} /> {generating ? "Жоспар құрылып жатыр..." : title}
          </button>
          {generating && <button type="button" className="ul-button ul-button-secondary w-full" onClick={() => pending.current?.abort()}>{locale === "ru" ? "Остановить генерацию" : "Генерацияны тоқтату"}</button>}
          {generationError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm leading-5 text-rose-800">{generationError}</p>}
          <p className="text-center text-[11px] leading-5 text-slate-500">
            {locale === "ru" ? "AI подготовит черновик. Проверьте факты, учебные цели и содержание перед уроком." : "AI алғашқы нұсқаны дайындайды. Сабақ алдында деректерді, оқу мақсаттары мен мазмұнды тексеріңіз."}
          </p>
        </form>

        <section className="min-w-0 space-y-5">
          {!document ? (
            <div className="dashboard-card flex min-h-72 flex-col items-center justify-center p-8 text-center">
              <div className="relative mb-5 aspect-[16/7] w-full max-w-[520px] overflow-hidden rounded-2xl">
                <Image
                  src={isOpenLesson ? "/images/ai-generated/open-classroom.webp" : "/images/ai-generated/qmg-workspace.webp"}
                  alt={placeholderImageAlt}
                  fill
                  sizes="(max-width: 1280px) 100vw, 42vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#17281c]/55 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-xl border border-white/60 bg-white/85 text-[#315BD6] shadow-lg backdrop-blur-md">
                  <CalendarDays size={19} />
                </div>
              </div>
              <h2 className="font-bold text-navy">Жоспарыңыз осы жерде ашылады</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Пән, оқу мақсаты және сабақ тақырыбын енгізіңіз. Нақты пәндік сұрақтар мен тапсырмалар үшін оқу материалын тіркеңіз.</p>
            </div>
          ) : (
            <>
              <div className="dashboard-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 no-print">
                <div>
                  <p className="text-xs font-semibold text-emerald-700">{document.documentType} · өңдеуге болады</p>
                  <h2 className="mt-1 text-base font-bold text-navy">{document.title}</h2>
                  <p className={`mt-1 inline-flex items-center gap-1 text-xs ${timeMatches ? "text-slate-500" : "text-rose-600"}`}>
                    <Clock3 size={13} /> Кезеңдер: {stageMinutes} / {document.duration} минут
                  </p>
                </div>
                <button type="button" onClick={() => void save()} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"><Save size={15} /> Сақтау</button>
              </div>
              <DocumentViewer document={document} />
              <section className="dashboard-card space-y-4 p-4 sm:p-5 no-print">
                <div className="flex flex-wrap gap-2"><button className="ul-icon-button disabled:opacity-30" onClick={undo} disabled={!past.length} aria-label="Undo"><Undo2 size={18} /></button><button className="ul-icon-button disabled:opacity-30" onClick={redo} disabled={!future.length} aria-label="Redo"><Redo2 size={18} /></button><button className="ul-button ul-button-secondary" disabled={document.stages.length >= 16} onClick={() => { remember(); setDocument(current => current ? { ...current, stages: [...current.stages, { phase: "Сабақтың ортасы", title: locale === "ru" ? "Новый этап" : "Жаңа кезең", minutes: 1, teacherAction: "", studentAction: "", assessment: "", resources: "" }] } : current); }}><Plus size={16} />{locale === "ru" ? "Добавить этап" : "Кезең қосу"}</button></div>
                <div>
                  <h3 className="font-bold text-navy">Сабақ кезеңдерін өңдеу</h3>
                  <p className="mt-1 text-xs text-slate-500">Өңдеген соң PDF/DOCX жүктеу немесе сақтауды басыңыз. Уақыт қосындысы жалпы ұзақтыққа тең болуы керек.</p>
                </div>
                {document.stages.map((stage, index) => (
                  <article key={index} className="rounded-xl border border-slate-200 p-3 sm:p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <select aria-label={locale === "ru" ? "Фаза урока" : "Сабақ фазасы"} value={stage.phase} onChange={event => { const phase = event.target.value as typeof stage.phase; remember(); setDocument(current => current ? { ...current, stages: current.stages.map((item, i) => i === index ? { ...item, phase } : item) } : current); }} className="ul-input max-w-full">{["Сабақтың басы", "Сабақтың ортасы", "Сабақтың соңы"].map(phase => <option key={phase}>{phase}</option>)}</select>
                      <div className="flex items-center gap-2">
                        <button type="button" disabled={document.stages.length <= 5} className="ul-icon-button disabled:opacity-30" aria-label={locale === "ru" ? "Удалить этап" : "Кезеңді жою"} onClick={() => { remember(); setDocument(current => current ? { ...current, stages: current.stages.filter((_, i) => i !== index) } : current); }}><Trash2 size={15} /></button>
                        <label htmlFor={`stage-minutes-${index}`} className="text-xs text-slate-500">Минут</label>
                        <input id={`stage-minutes-${index}`} type="number" min={0} max={document.duration} value={stage.minutes} onChange={(event) => updateStage(index, "minutes", event.target.value)} className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 text-sm" />
                      </div>
                    </div>
                    <label className="mb-3 block text-sm font-semibold text-slate-700">
                      Кезең атауы
                      <input value={stage.title} onChange={(event) => updateStage(index, "title", event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal" />
                    </label>
                    <div className="grid gap-3 lg:grid-cols-2">
                      {(["teacherAction", "studentAction", "assessment", "resources"] as const).map((fieldName) => (
                        <label key={fieldName} className="block text-xs font-semibold text-slate-600">
                          {{ teacherAction: "Педагогтің әрекеті", studentAction: "Оқушының әрекеті", assessment: "Бағалау", resources: "Ресурстар" }[fieldName]}
                          <textarea value={stage[fieldName]} onChange={(event) => updateStage(index, fieldName, event.target.value)} rows={3} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal leading-5 text-slate-700" />
                        </label>
                      ))}
                    </div>
                  </article>
                ))}
              </section>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function initialForm(teacher: string, openLesson: boolean): Record<string, string> {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  return {
    subject: "",
    grade: "",
    educationType: "school",
    topic: "",
    section: "",
    learningObjective: "",
    lessonObjective: "",
    duration: "45",
    studentCount: "25",
    teacher: teacher === "Мұғалім" ? "" : teacher,
    date: localDate,
    teachingMethods: "",
    assessmentMethods: "",
    studentLevel: "",
    specialNeeds: "",
    resources: "",
    comment: "",
    sourceText: "",
    sourceName: "",
    format: openLessonFormats[1],
    technologies: openLesson ? "Топтық зерттеу, қалыптастырушы бағалау" : "",
  };
}
