"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BookOpen, Clock3, GraduationCap, Save, Sparkles } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import DocumentViewer from "@/components/document-viewer";
import SourceMaterialInput from "@/components/source-material-input";
import GeneratorShell from "@/components/generator-shell";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { Card, EmptyState, Skeleton, Badge } from "@/components/ui/feedback";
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
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const topicParam = searchParams.get("topic");
  const { projects, hydrated, teacherName, locale, addProject, updateProject, notify } = useApp();
  const text = translations[locale];
  const g = text.generator;
  const title = isOpenLesson ? g.openLessonTitle : g.plannerTitle;
  const description = isOpenLesson ? g.openLessonDesc : g.plannerDesc;
  const existing = useMemo(() => projects.find((project) => project.id === editId), [projects, editId]);
  const [form, setForm] = useState<Record<string, string>>(() => initialForm(teacherName, isOpenLesson));
  const [document, setDocument] = useState<LessonDocument | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState("");
  const [stage, setStage] = useState<number | null>(null);
  const stageTimers = useRef<number[]>([]);

  useEffect(() => {
    if (!hydrated || !editId) return;
    if (!existing) {
      notify(g.projectNotFound);
      return;
    }
    if (existing.type !== (isOpenLesson ? "Ашық сабақ" : "ҚМЖ")) {
      notify(g.projectNotFound);
      return;
    }
    queueMicrotask(() => {
      setForm({ ...initialForm(teacherName, isOpenLesson), ...existing.form });
      setDocument(
        existing.document?.documentType === (isOpenLesson ? "Ашық сабақ" : "ҚМЖ")
          ? existing.document as LessonDocument
          : null,
      );
      setSavedId(existing.id);
    });
  }, [hydrated, editId, existing, isOpenLesson, teacherName, notify, g.projectNotFound]);

  // Тема из дашборда: /planner?topic=...
  const [appliedTopic, setAppliedTopic] = useState<string | null>(null);
  if (topicParam && !editId && appliedTopic !== topicParam) {
    setAppliedTopic(topicParam);
    setForm((current) => (current.topic ? current : { ...current, topic: topicParam }));
  }

  useEffect(() => () => {
    stageTimers.current.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const stageMinutes = document?.stages.reduce((sum, item) => sum + item.minutes, 0) || 0;
  const timeMatches = document !== null && stageMinutes === document.duration;

  function changeField(name: string, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGenerating(true);
    setGenerationError("");
    setStage(0);
    stageTimers.current.forEach((timer) => window.clearTimeout(timer));
    stageTimers.current = [
      window.setTimeout(() => setStage(1), 2500),
      window.setTimeout(() => setStage(2), 8000),
    ];
    try {
      if (isOpenLesson) openLessonFormSchema.parse(form);
      else lessonFormSchema.parse(form);
      const response = await fetch("/api/ai/lesson-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: isOpenLesson ? "Ашық сабақ" : "ҚМЖ", form }),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        const message = data && typeof data === "object" && "error" in data && typeof data.error === "string"
          ? data.error
          : g.generateFailed;
        throw new Error(message);
      }
      if (!data || typeof data !== "object" || !("document" in data)) {
        throw new Error(g.invalidStructure);
      }
      const result = isOpenLesson
        ? openLessonDocumentSchema.parse(data.document)
        : lessonPlanDocumentSchema.parse(data.document);
      setDocument(result);
      setSavedId(editId && existing ? existing.id : null);
      notify(g.planReady);
    } catch (error) {
      const message = error && typeof error === "object" && "issues" in error && Array.isArray(error.issues)
        ? (error.issues[0] as { message?: string } | undefined)?.message
        : error instanceof Error ? error.message : null;
      const errorMessage = typeof message === "string" ? message : g.generateFailed;
      setGenerationError(errorMessage);
      notify(errorMessage);
    } finally {
      stageTimers.current.forEach((timer) => window.clearTimeout(timer));
      stageTimers.current = [];
      setStage(null);
      setGenerating(false);
    }
  }

  function updateStage(index: number, field: "title" | "teacherAction" | "studentAction" | "assessment" | "descriptors" | "differentiation" | "reflection" | "resources" | "minutes", value: string) {
    setDocument((current) => current ? {
      ...current,
      stages: current.stages.map((item, stageIndex) => stageIndex === index
        ? { ...item, [field]: field === "minutes" ? Number(value) : value }
        : item),
    } : current);
  }

  function save() {
    if (!document) {
      notify(g.createPlanFirst);
      return;
    }
    if (stageMinutes !== document.duration) {
      notify(`${g.timeMismatch} ${stageMinutes} / ${document.duration}`);
      return;
    }
    const sections: ProjectSection[] = document.stages.map((item) => ({
      title: `${item.title} (${item.minutes} ${g.minutes.toLowerCase()})`,
      content: [
        `${g.teacherAction}: ${item.teacherAction}`,
        `${g.studentAction}: ${item.studentAction}`,
        `${g.assessment}: ${item.assessment}`,
        `Дескрипторлар: ${item.descriptors || "-"}`,
        `Саралау: ${item.differentiation || "-"}`,
        `Рефлексия: ${item.reflection || "-"}`,
        `${g.resources}: ${item.resources}`,
      ].join("\n"),
    }));
    try {
      if (savedId) {
        if (updateProject(savedId, { title: document.title, subject: document.subject, form: { ...form }, sections, document })) {
          notify(g.projectUpdated);
        }
      } else {
        const saved = addProject({
          title: document.title,
          subject: document.subject,
          type: document.documentType,
          form: { ...form },
          sections,
          document,
        });
        setSavedId(saved.id);
        notify(g.projectSaved);
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : g.projectSaveFailed);
    }
  }

  if (!hydrated) {
    return (
      <div className="mx-auto w-full max-w-[1440px] space-y-5" aria-busy="true">
        <Skeleton className="h-9 w-64 max-w-full" />
        <div className="grid gap-5 lg:grid-cols-[minmax(320px,0.85fr)_minmax(0,1.15fr)]">
          <Skeleton className="h-[520px]" />
          <Skeleton className="h-[520px]" />
        </div>
      </div>
    );
  }

  const isSchool = (form.educationType || "school") === "school";
  const yearCount = isSchool ? 11 : 4;

  const formPanel = (
    <Card className="p-5 sm:p-6">
      <h2 className="text-[16px] font-bold tracking-tight" style={{ color: "var(--color-fg)" }}>{g.lessonData}</h2>
      <p className="mt-1 text-[12px]" style={{ color: "var(--color-fg-subtle)" }}>{g.lessonDataHint}</p>

      <form onSubmit={generate} className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={g.fieldSubject} required value={form.subject || ""} onChange={(e) => changeField("subject", e.target.value)} placeholder={g.fieldSubjectPh} />
          <Select
            label={g.educationLevel}
            value={form.educationType || "school"}
            onChange={(e) => { changeField("educationType", e.target.value); changeField("grade", ""); }}
          >
            <option value="school">{g.schoolStudent}</option>
            <option value="college">{g.collegeStudent}</option>
            <option value="university">{g.universityStudent}</option>
          </Select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select label={isSchool ? g.grade : g.course} required value={form.grade || ""} onChange={(e) => changeField("grade", e.target.value)}>
            <option value="" disabled>{g.choose}</option>
            {Array.from({ length: yearCount }, (_, index) => String(index + 1)).map((year) => (
              <option key={year} value={year}>
                {year} {isSchool ? g.classLabel : g.courseLabel}
              </option>
            ))}
          </Select>
          <Input label={g.date} type="date" required={false} value={form.date || ""} onChange={(e) => changeField("date", e.target.value)} />
        </div>

        <Input label={g.fieldTopic} required value={form.topic || ""} onChange={(e) => changeField("topic", e.target.value)} placeholder={g.fieldTopicPh} />
        {!isOpenLesson && (
          <Input label={g.section} required={false} value={form.section || ""} onChange={(e) => changeField("section", e.target.value)} />
        )}
        <Select label={locale === "ru" ? "Язык результата" : "Нәтиже тілі"} value={form.language || "kk"} onChange={(e) => changeField("language", e.target.value)}>
          <option value="kk">Қазақша</option>
          <option value="ru">Русский</option>
        </Select>
        <Textarea label={g.learningObjective} required={false} rows={2} value={form.learningObjective || ""} onChange={(e) => changeField("learningObjective", e.target.value)} placeholder={g.fieldGoalPh} />
        <Textarea
          label={g.lessonObjective}
          required={false}
          rows={2}
          value={form.lessonObjective || ""}
          onChange={(e) => changeField("lessonObjective", e.target.value)}
          placeholder={locale === "ru" ? "Введите цель урока или разрешите AI сформировать её" : "Сабақ мақсатын енгізіңіз немесе AI-ға құрастыруға мүмкіндік беріңіз"}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={g.duration} type="number" required={false} min={20} max={120} value={form.duration || ""} onChange={(e) => changeField("duration", e.target.value)} />
          <Input
            label={g.studentCount}
            type="number"
            required={false}
            min={0}
            max={60}
            value={form.studentCount || ""}
            onChange={(e) => changeField("studentCount", e.target.value)}
            placeholder={locale === "ru" ? "Например: 25" : "Мысалы: 25"}
          />
        </div>
        <Input label={g.teacherName} required={false} value={form.teacher || ""} onChange={(e) => changeField("teacher", e.target.value)} placeholder={teacherName} />

        {isOpenLesson && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label={g.openLessonFormat} value={form.format || openLessonFormats[1]} onChange={(e) => changeField("format", e.target.value)}>
              {openLessonFormats.map((format) => <option key={format} value={format}>{format}</option>)}
            </Select>
            <Input label={g.technologies} required={false} value={form.technologies || ""} onChange={(e) => changeField("technologies", e.target.value)} />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={g.teachingMethods} required={false} value={form.teachingMethods || ""} onChange={(e) => changeField("teachingMethods", e.target.value)} />
          <Input label={g.assessmentMethods} required={false} value={form.assessmentMethods || ""} onChange={(e) => changeField("assessmentMethods", e.target.value)} />
          <Input label={g.studentLevel} required={false} value={form.studentLevel || ""} onChange={(e) => changeField("studentLevel", e.target.value)} />
          <Input label={g.specialNeeds} required={false} value={form.specialNeeds || ""} onChange={(e) => changeField("specialNeeds", e.target.value)} />
        </div>
        <Input label={g.resources} required={false} value={form.resources || ""} onChange={(e) => changeField("resources", e.target.value)} />

        <SourceMaterialInput
          text={form.sourceText || ""}
          sourceName={form.sourceName || ""}
          onTextChange={(value) => changeField("sourceText", value)}
          onSourceNameChange={(value) => changeField("sourceName", value)}
        />

        <Textarea label={g.comment} required={false} rows={3} value={form.comment || ""} onChange={(e) => changeField("comment", e.target.value)} />

        <Button type="submit" block size="lg" loading={generating} icon={<Sparkles size={17} />}>
          {generating ? text.common.generating : title}
        </Button>

        {generationError && (
          <div className="rounded-[10px] border p-3" style={{ borderColor: "var(--color-danger)", background: "var(--color-danger-soft)" }} role="alert">
            <p className="text-[13px] font-medium leading-5" style={{ color: "var(--color-danger)" }}>{generationError}</p>
            <Button type="submit" variant="danger-soft" size="sm" className="mt-2.5">{text.common.retry}</Button>
          </div>
        )}

        <p className="text-center text-[11px] leading-5" style={{ color: "var(--color-fg-subtle)" }}>
          {g.serverNote}{" "}
          <Link href="/login" className="font-semibold underline" style={{ color: "var(--color-accent)" }}>{g.signIn}</Link>
        </p>
      </form>
    </Card>
  );

  const resultPanel = generating && !document ? (
    <Card className="p-5 sm:p-6">
      <div className="space-y-4">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    </Card>
  ) : !document ? (
    <Card>
      <EmptyState
        icon={isOpenLesson ? GraduationCap : BookOpen}
        title={g.planHere}
        body={g.planHereHint}
        ornament
      />
    </Card>
  ) : (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <Badge tone="accent">{document.documentType} · {g.editable}</Badge>
          <h2 className="mt-2 text-[16px] font-bold tracking-tight" style={{ color: "var(--color-fg)" }}>{document.title}</h2>
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: timeMatches ? "var(--color-fg-muted)" : "var(--color-danger)" }}>
            <Clock3 size={13} aria-hidden /> {g.stageMinutes}: {stageMinutes} / {document.duration} {g.minutes.toLowerCase()}
          </p>
        </div>
        <Button onClick={save} icon={<Save size={15} />}>{text.common.save}</Button>
      </Card>

      <DocumentViewer document={document} />

      <Card className="space-y-4 p-4 sm:p-5">
        <div>
          <h3 className="text-[15px] font-bold tracking-tight" style={{ color: "var(--color-fg)" }}>{g.editStages}</h3>
          <p className="mt-1 text-[12px] leading-5" style={{ color: "var(--color-fg-subtle)" }}>{g.editStagesHint}</p>
        </div>
        {document.stages.map((item, index) => (
          <article key={`${item.title}-${index}`} className="rounded-[12px] border p-3.5" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-2)" }}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <Badge tone="neutral">{item.phase}</Badge>
              <div className="flex items-center gap-2">
                <label htmlFor={`stage-minutes-${index}`} className="text-[12px] font-semibold" style={{ color: "var(--color-fg-muted)" }}>{g.minutes}</label>
                <input
                  id={`stage-minutes-${index}`}
                  type="number"
                  min={0}
                  max={document.duration}
                  value={item.minutes}
                  onChange={(e) => updateStage(index, "minutes", e.target.value)}
                  className="ui-input"
                  style={{ width: 76, minHeight: 36, padding: "6px 10px" }}
                />
              </div>
            </div>
            <Input label={g.stageName} value={item.title} onChange={(e) => updateStage(index, "title", e.target.value)} containerClassName="mb-3" />
            <div className="grid gap-3 lg:grid-cols-2">
              <Textarea label={g.teacherAction} rows={3} value={item.teacherAction} onChange={(e) => updateStage(index, "teacherAction", e.target.value)} />
              <Textarea label={g.studentAction} rows={3} value={item.studentAction} onChange={(e) => updateStage(index, "studentAction", e.target.value)} />
              <Textarea label={g.assessment} rows={3} value={item.assessment} onChange={(e) => updateStage(index, "assessment", e.target.value)} />
              <Textarea label={g.resources} rows={3} value={item.resources} onChange={(e) => updateStage(index, "resources", e.target.value)} />
            </div>
          </article>
        ))}
      </Card>
    </div>
  );

  return (
    <GeneratorShell
      icon={isOpenLesson ? GraduationCap : BookOpen}
      title={title}
      description={description}
      form={formPanel}
      result={resultPanel}
      stage={stage}
      stageLabels={[text.common.stageStructure, text.common.stageText, text.common.stageTable]}
    />
  );
}

function initialForm(teacher: string, openLesson: boolean): Record<string, string> {
  return {
    subject: "",
    grade: "",
    educationType: "school",
    language: "kk",
    topic: "",
    section: "",
    learningObjective: "",
    lessonObjective: "",
    duration: "45",
    studentCount: "",
    teacher: "",
    date: "",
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
