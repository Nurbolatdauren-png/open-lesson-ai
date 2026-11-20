"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ClipboardCheck,
  Copy,
  Download,
  FileDown,
  FileText,
  ListChecks,
  Presentation,
  Printer,
  Save,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { createSectionsDocx, preparePdfClone, saveBlob } from "@/lib/document-export";
import type { ProjectSection, ProjectType } from "@/lib/projects";
import GeneratorShell from "@/components/generator-shell";
import { Button, IconButton } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { Card, EmptyState, Skeleton, Badge } from "@/components/ui/feedback";
import SourceMaterialInput from "@/components/source-material-input";

type Route = "presentation" | "tasks" | "quiz";

const ICONS: Record<Route, LucideIcon> = {
  presentation: Presentation,
  tasks: ListChecks,
  quiz: ClipboardCheck,
};

const TYPES: Record<Route, ProjectType> = {
  presentation: "Презентация",
  tasks: "Тапсырма",
  quiz: "Тест",
};

const COUNT_LIMITS: Record<Route, { min: number; max: number; fallback: number }> = {
  presentation: { min: 3, max: 20, fallback: 8 },
  tasks: { min: 1, max: 12, fallback: 6 },
  quiz: { min: 3, max: 20, fallback: 8 },
};

function isProjectSection(value: unknown): value is ProjectSection {
  if (!value || typeof value !== "object") return false;
  return "title" in value && typeof value.title === "string" && value.title.trim().length > 0 &&
    "content" in value && typeof value.content === "string" && value.content.trim().length > 0;
}

function safeFilename(title: string) {
  return title.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-").trim() || "ustazlab";
}

export default function GeneratorPage({ route }: { route: string }) {
  const typedRoute = (route as Route) in ICONS ? (route as Route) : "presentation";
  const { projects, hydrated, addProject, updateProject, notify, locale } = useApp();
  const text = translations[locale];
  const g = text.generator;
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const topicParam = searchParams.get("topic");
  const existing = useMemo(() => projects.find((project) => project.id === editId), [projects, editId]);

  const [form, setForm] = useState<Record<string, string>>({});
  const [sections, setSections] = useState<ProjectSection[]>([]);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [stage, setStage] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const pdfRef = useRef<HTMLDivElement>(null);
  const stageTimers = useRef<number[]>([]);

  const limits = COUNT_LIMITS[typedRoute];
  const isPresentation = typedRoute === "presentation";
  const title = isPresentation ? g.presentationTitle : typedRoute === "tasks" ? g.tasksTitle : g.quizTitle;
  const description = isPresentation ? g.presentationDesc : typedRoute === "tasks" ? g.tasksDesc : g.quizDesc;

  // Загрузка существующего проекта
  useEffect(() => {
    if (!hydrated || !editId) return;
    queueMicrotask(() => {
      if (existing) {
        setForm(existing.form);
        setSections(existing.sections.map((section) => ({ ...section })));
        setSavedId(existing.id);
      } else {
        notify(g.projectNotFound);
      }
    });
  }, [hydrated, editId, existing, notify, g.projectNotFound]);

  // Тема из дашборда
  const [appliedTopic, setAppliedTopic] = useState<string | null>(null);
  if (topicParam && !editId && appliedTopic !== topicParam) {
    setAppliedTopic(topicParam);
    setForm((current) => (current.topic ? current : { ...current, topic: topicParam }));
  }

  useEffect(() => () => {
    stageTimers.current.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const subject = form.subject?.trim() || (locale === "ru" ? "Новый проект" : "Жаңа жоба");
  const topic = form.topic?.trim() || title;
  const projectTitle = `${subject} — ${topic}`;

  function setField(name: string, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGenerating(true);
    setError("");
    setStage(0);
    stageTimers.current.forEach((timer) => window.clearTimeout(timer));
    stageTimers.current = [
      window.setTimeout(() => setStage(1), 2200),
      window.setTimeout(() => setStage(2), 6000),
    ];
    try {
      const response = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: typedRoute, form }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message = result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : g.generateFailed;
        throw new Error(message);
      }
      if (!result || typeof result !== "object" || !("sections" in result) || !Array.isArray(result.sections)) {
        throw new Error(g.invalidStructure);
      }
      const generated = result.sections.filter(isProjectSection);
      if (!generated.length) throw new Error(g.emptyResult);
      setSections(generated);
      setSavedId(null);
      notify(g.materialReady);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : g.generateFailed;
      setError(message);
      notify(message);
    } finally {
      stageTimers.current.forEach((timer) => window.clearTimeout(timer));
      stageTimers.current = [];
      setStage(null);
      setGenerating(false);
    }
  }

  function handleSave() {
    if (!sections.length) {
      notify(g.saveFirst);
      return;
    }
    if (savedId) {
      if (updateProject(savedId, { title: projectTitle, subject, form: { ...form }, sections })) notify(g.projectUpdated);
      return;
    }
    try {
      const saved = addProject({ title: projectTitle, subject, type: TYPES[typedRoute], form: { ...form }, sections });
      setSavedId(saved.id);
      notify(g.projectSaved);
    } catch {
      notify(g.projectSaveFailed);
    }
  }

  async function handleCopy() {
    const value = `${projectTitle}\n\n${sections.map((section) => `${section.title}\n${section.content}`).join("\n\n")}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const area = document.createElement("textarea");
        area.value = value;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(area);
        if (!ok) throw new Error("copy-failed");
      }
      notify(g.copied);
    } catch {
      notify(text.common.copyFailed);
    }
  }

  function updateSection(index: number, content: string) {
    setSections((current) => current.map((section, i) => (i === index ? { ...section, content } : section)));
  }

  async function downloadDocx() {
    setExporting(true);
    try {
      const blob = await createSectionsDocx(projectTitle, subject, sections);
      saveBlob(blob, `${safeFilename(projectTitle)}.docx`);
      notify(g.docxReady);
    } catch (caught) {
      notify(caught instanceof Error ? caught.message : g.docxFailed);
    } finally {
      setExporting(false);
    }
  }

  async function downloadPdf() {
    if (!pdfRef.current) {
      notify(g.pdfViewMissing);
      return;
    }
    setExporting(true);
    try {
      const { default: html2pdf } = await import("html2pdf.js");
      await html2pdf().set({
        margin: [12, 10, 14, 10],
        filename: `${safeFilename(projectTitle)}.pdf`,
        image: { type: "jpeg", quality: 0.96 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", onclone: preparePdfClone },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["css", "legacy"], avoid: [".export-section"] },
      }).from(pdfRef.current).save();
      notify(g.pdfReady);
    } catch {
      notify(g.pdfFailed);
    } finally {
      setExporting(false);
    }
  }

  async function downloadPptx() {
    setExporting(true);
    try {
      const response = await fetch("/api/presentations/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: projectTitle,
          subject,
          grade: form.grade?.trim() || "—",
          sections,
        }),
      });
      if (!response.ok) {
        const result: unknown = await response.json();
        const message = result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : g.pptxFailed;
        throw new Error(message);
      }
      saveBlob(await response.blob(), `${safeFilename(projectTitle)}.pptx`);
      notify(g.pptxReady);
    } catch (caught) {
      notify(caught instanceof Error ? caught.message : g.pptxFailed);
    } finally {
      setExporting(false);
    }
  }

  const stageLabels = isPresentation
    ? [text.common.stageStructure, text.common.stageText, text.common.stageSlides]
    : [text.common.stageStructure, text.common.stageText, text.common.stageTable];

  const formPanel = (
    <Card className="p-5 sm:p-6">
      <h2 className="text-[16px] font-bold tracking-tight" style={{ color: "var(--color-fg)" }}>{g.lessonData}</h2>
      <p className="mt-1 text-[12px]" style={{ color: "var(--color-fg-subtle)" }}>{g.lessonDataHint}</p>

      <form onSubmit={handleGenerate} className="mt-5 space-y-4">
        <Input
          label={g.fieldTopic}
          required
          value={form.topic || ""}
          onChange={(event) => setField("topic", event.target.value)}
          placeholder={g.fieldTopicPh}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={g.fieldSubject}
            required
            value={form.subject || ""}
            onChange={(event) => setField("subject", event.target.value)}
            placeholder={g.fieldSubjectPh}
          />
          <Input
            label={g.fieldGrade}
            required
            value={form.grade || ""}
            onChange={(event) => setField("grade", event.target.value)}
            placeholder={g.fieldGradePh}
            inputMode="numeric"
          />
        </div>
        <Input
          label={isPresentation ? g.fieldSlideCount : typedRoute === "tasks" ? g.fieldTaskCount : g.fieldQuizCount}
          required
          type="number"
          min={limits.min}
          max={limits.max}
          value={form[isPresentation ? "slideCount" : "count"] ?? String(limits.fallback)}
          onChange={(event) => setField(isPresentation ? "slideCount" : "count", event.target.value)}
        />
        {isPresentation ? (
          <Select
            label={g.fieldStyle}
            value={form.style || g.styleModern}
            onChange={(event) => setField("style", event.target.value)}
          >
            {[g.styleModern, g.styleScience, g.styleKids, g.styleClassic].map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </Select>
        ) : (
          <>
            {typedRoute === "tasks" && (
              <Select
                label={locale === "ru" ? "Тип задания" : "Тапсырма түрі"}
                value={form.taskType || (locale === "ru" ? "Тест" : "Тест")}
                onChange={(event) => setField("taskType", event.target.value)}
              >
                {(locale === "ru"
                  ? ["Тест", "Открытые вопросы", "Практическая работа", "Сопоставление", "Заполнение пропусков", "Групповая работа"]
                  : ["Тест", "Ашық сұрақтар", "Практикалық тапсырма", "Сәйкестендіру", "Бос орынды толтыру", "Топтық жұмыс"]
                ).map((option) => <option key={option} value={option}>{option}</option>)}
              </Select>
            )}
            <Select
              label={g.fieldDifficulty}
              value={form.difficulty || g.diffMedium}
              onChange={(event) => setField("difficulty", event.target.value)}
            >
              {[g.diffEasy, g.diffMedium, g.diffHard].map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </Select>
          </>
        )}
        <Textarea
          label={g.fieldGoal}
          rows={3}
          value={form.goal || ""}
          onChange={(event) => setField("goal", event.target.value)}
          placeholder={g.fieldGoalPh}
        />
        {!isPresentation && (
          <SourceMaterialInput
            text={form.sourceText || ""}
            sourceName={form.sourceName || ""}
            onTextChange={(value) => setField("sourceText", value)}
            onSourceNameChange={(value) => setField("sourceName", value)}
            label={locale === "ru" ? "Учебный материал (необязательно)" : "Оқу материалы (міндетті емес)"}
          />
        )}

        <Button type="submit" block size="lg" loading={generating} icon={<Sparkles size={17} />}>
          {generating ? text.common.generating : title}
        </Button>

        {error && (
          <div className="rounded-[10px] border p-3" style={{ borderColor: "var(--color-danger)", background: "var(--color-danger-soft)" }} role="alert">
            <p className="text-[13px] font-medium leading-5" style={{ color: "var(--color-danger)" }}>{error}</p>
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

  const resultPanel = generating && sections.length === 0 ? (
    <Card className="p-5 sm:p-6">
      <div className="space-y-4">
        <Skeleton className="h-6 w-2/3" />
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-16 w-full" />
          </div>
        ))}
      </div>
    </Card>
  ) : sections.length === 0 ? (
    <Card>
      <EmptyState
        icon={ICONS[typedRoute]}
        title={g.resultHere}
        body={g.resultHereHint}
        ornament
      />
    </Card>
  ) : (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:p-5" style={{ borderColor: "var(--color-border)" }}>
        <div className="min-w-0">
          <Badge tone="accent">{TYPES[typedRoute]} · {g.editable}</Badge>
          <h2 className="mt-2 truncate text-[16px] font-bold tracking-tight" style={{ color: "var(--color-fg)" }}>{projectTitle}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" onClick={handleSave} icon={<Save size={14} />}>{text.common.save}</Button>
          <IconButton label={text.common.copy} size="sm" bordered onClick={() => void handleCopy()}><Copy size={15} /></IconButton>
          <IconButton label="DOCX" size="sm" bordered disabled={exporting} onClick={() => void downloadDocx()}><Download size={15} /></IconButton>
          {isPresentation && (
            <IconButton label="PPTX" size="sm" bordered disabled={exporting} onClick={() => void downloadPptx()}><Presentation size={15} /></IconButton>
          )}
          <IconButton label="PDF" size="sm" bordered disabled={exporting} onClick={() => void downloadPdf()}><FileDown size={15} /></IconButton>
          <IconButton label={text.common.print} size="sm" bordered onClick={() => window.print()}><Printer size={15} /></IconButton>
        </div>
      </div>

      <div ref={pdfRef} className="p-4 sm:p-5">
        {isPresentation ? (
          <div className="space-y-4">
            {sections.map((section, index) => (
              <article key={`${section.title}-${index}`} className="export-section">
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-[11px] font-bold" style={{ color: "var(--color-fg-subtle)" }}>
                    {g.slideLabel} {index + 1} / {sections.length}
                  </span>
                </div>
                <div className="aspect-video overflow-hidden rounded-[10px] border p-4 sm:p-6" style={{ borderColor: "#DDE7EF", background: "#fff", color: "#0F2236" }}>
                  <h3 className="text-[15px] font-extrabold leading-tight sm:text-[18px]">{section.title}</h3>
                  <textarea
                    aria-label={`${section.title} ${g.sectionContent}`}
                    value={section.content}
                    onChange={(event) => updateSection(index, event.target.value)}
                    rows={6}
                    className="mt-3 w-full resize-y rounded-[8px] border-0 bg-transparent p-0 text-[12px] leading-6 outline-none sm:text-[13px]"
                    style={{ color: "#4A6076" }}
                  />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="a4-document" style={{ minWidth: 0 }}>
            <div className="a4-document__header">
              <h2>{projectTitle}</h2>
            </div>
            <div className="space-y-3">
              {sections.map((section, index) => (
                <article key={`${section.title}-${index}`} className="export-section rounded-[10px] border p-3.5" style={{ borderColor: "#DDE7EF" }}>
                  <h3 className="text-[13px] font-bold" style={{ color: "#0F2236" }}>{section.title}</h3>
                  <textarea
                    aria-label={`${section.title} ${g.sectionContent}`}
                    value={section.content}
                    onChange={(event) => updateSection(index, event.target.value)}
                    rows={Math.max(4, section.content.split("\n").length)}
                    className="mt-2 w-full resize-y rounded-[8px] border-0 bg-transparent p-0 text-[12px] leading-6 outline-none"
                    style={{ color: "#4A6076" }}
                  />
                </article>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 border-t px-4 py-3 text-[12px] sm:px-5" style={{ borderColor: "var(--color-border)", color: "var(--color-fg-subtle)" }}>
        <FileText size={14} aria-hidden /> {g.keepSaved}
      </div>
    </Card>
  );

  return (
    <GeneratorShell
      icon={ICONS[typedRoute]}
      title={title}
      description={description}
      form={formPanel}
      result={resultPanel}
      stage={stage}
      stageLabels={stageLabels}
    />
  );
}
