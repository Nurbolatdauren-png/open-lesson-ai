"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Clipboard, Download, FileDown, FileText, LoaderCircle, Presentation, Printer, Save, Sparkles } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { generatorConfigs } from "@/lib/generators";
import { createSectionsDocx, preparePdfClone, saveBlob } from "@/lib/document-export";
import type { ProjectSection } from "@/lib/projects";

export default function GeneratorPage({ route }: { route: string }) {
  const config = generatorConfigs[route];
  const { projects, hydrated, addProject, updateProject, notify } = useApp();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const existing = useMemo(() => projects.find((project) => project.id === editId), [projects, editId]);
  const defaults = useMemo(() => Object.fromEntries((config?.fields || []).map(field => [field.name,
    field.type === "select" ? field.options?.[0] || "" : field.type === "number"
      ? field.name === "slideCount" ? "8" : field.name === "duration" ? "45" : field.name === "count" ? (route === "quiz" ? "8" : "6") : ""
      : "",
  ])), [config, route]);
  const [form, setForm] = useState<Record<string, string>>(() => ({...defaults}));
  const [sections, setSections] = useState<ProjectSection[]>([]);
  const [savedId, setSavedId] = useState<string | null>(null);
  const documentVersion = useRef<string | undefined>(undefined);
  const loadedEdit = useRef<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const pdfRef = useRef<HTMLDivElement>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  useEffect(() => {
    if (!hydrated) return;
    if (!editId) return;
    if (loadedEdit.current === editId) return;
    queueMicrotask(() => {
      if (existing) {
        loadedEdit.current = editId;
        documentVersion.current = existing.updatedAt;
        setForm({...defaults, ...existing.form});
        setSections(existing.sections.map((section) => ({ ...section })));
        setSavedId(existing.id);
      } else notify("Бұл жоба табылмады немесе жойылған.");
    });
  }, [hydrated, editId, existing, notify, defaults]);

  if (!config) return null;

  const subject = form.subject?.trim() || "Жаңа жоба";
  const topic = form.topic?.trim() || config.title;
  const projectTitle = `${subject} — ${topic}`;
  const isPlanner = route === "planner";

  async function handleGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = new AbortController();
    setGenerating(true);
    try {
      const response = await fetch("/api/ai/generate", {
        signal: pending.current.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: route, form }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message = result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : "AI сұрауын орындау мүмкін болмады.";
        throw new Error(message);
      }
      if (
        !result ||
        typeof result !== "object" ||
        !("sections" in result) ||
        !Array.isArray(result.sections) ||
        !result.sections.every((section) =>
          section &&
          typeof section === "object" &&
          "title" in section &&
          typeof section.title === "string" &&
          "content" in section &&
          typeof section.content === "string",
        )
      ) {
        throw new Error("AI жауабы жарамсыз құрылымда қайтарылды.");
      }
      const generated = result.sections.filter(isProjectSection);
      if (generated.length !== result.sections.length) throw new Error("AI нәтижесінің бір бөлігі жарамсыз.");
      if (!generated.length) throw new Error("Нәтиже құрастырылмады.");
      setSections(generated);
      setSavedId(null);
      notify("UstazLab материалды дайындады. Қажет болса, өңдеп сақтаңыз.");
    } catch (error) {
      notify(error instanceof Error && error.name === "AbortError" ? "Генерация тоқтатылды." : error instanceof Error ? error.message : "Материал жасау кезінде қате пайда болды.");
    } finally {
      setGenerating(false);
      pending.current = null;
    }
  }

  function isProjectSection(value: unknown): value is ProjectSection {
    if (!value || typeof value !== "object") return false;
    return "title" in value &&
      typeof value.title === "string" &&
      value.title.trim().length > 0 &&
      "content" in value &&
      typeof value.content === "string" &&
      value.content.trim().length > 0;
  }

  async function handleSave(asCopy = false) {
    if (!sections.length) {
      notify("Алдымен материалды жасаңыз.");
      return;
    }
    try { if (savedId && !asCopy) {
      const confirmed = await updateProject(savedId, { title: projectTitle, subject, form: { ...form }, sections }, documentVersion.current);
      documentVersion.current = confirmed.updatedAt;
      notify("Өзгерістер жобаға сақталды.");
    } else {
        const saved = await addProject({ title: projectTitle, subject, type: config.type, form: { ...form }, sections });
        setSavedId(saved.id);
        documentVersion.current = saved.updatedAt;
        notify("Жоба «Менің жобаларым» бөліміне сақталды.");
    } } catch (error) {
      notify(error instanceof Error ? error.message : "Жобаны сақтау мүмкін болмады.");
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(`${projectTitle}\n\n${sections.map((section) => `${section.title}\n${section.content}`).join("\n\n")}`);
      notify("Материал алмасу буферіне көшірілді.");
    } catch {
      notify("Көшіру мүмкін болмады. Браузердің алмасу буферіне рұқсатын тексеріңіз.");
    }
  }

  function updateSection(index: number, content: string) {
    setSections((current) => current.map((section, sectionIndex) => (sectionIndex === index ? { ...section, content } : section)));
  }

  async function downloadDocx() {
    setExporting(true);
    try {
      const blob = await createSectionsDocx(projectTitle, subject, sections);
      saveBlob(blob, `${safeFilename(projectTitle)}.docx`);
      notify("DOCX құжаты жүктелді.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "DOCX құжатын жасау мүмкін болмады.");
    } finally {
      setExporting(false);
    }
  }

  async function downloadPdf() {
    if (!pdfRef.current) {
      notify("PDF жасауға арналған құжат көрінісі табылмады.");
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
      notify("PDF құжаты жүктелді.");
    } catch {
      notify("PDF жасау мүмкін болмады. Басып шығару терезесі арқылы сақтап көріңіз.");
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
          grade: form.grade || "",
          sections,
        }),
      });
      if (!response.ok) {
        const result: unknown = await response.json();
        const message = result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : "PPTX экспортын жасау мүмкін болмады.";
        throw new Error(message);
      }
      saveBlob(await response.blob(), `${safeFilename(projectTitle)}.pptx`);
      notify("PPTX презентациясы жүктелді.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "PPTX презентациясын жасау мүмкін болмады.");
    } finally {
      setExporting(false);
    }
  }

  function safeFilename(title: string) {
    return title.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-").trim() || "open-lesson";
  }

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-7 animate-fade-in">
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-purple-100 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700">
            <Sparkles size={14} /> UstazLab · Өңдеуге болатын материал
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-navy">{config.title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{config.description}</p>
        </div>
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-50 text-3xl">{config.icon}</div>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(320px,0.82fr)_minmax(0,1.18fr)]">
        <form onSubmit={handleGenerate} className="dashboard-card space-y-5 p-5 sm:p-7 no-print">
          <div>
            <h2 className="text-lg font-bold text-navy">Сабақ мәліметтері</h2>
            <p className="mt-1 text-xs text-slate-400">Міндетті өрістерді толтырып, нәтиже жасаңыз.</p>
          </div>
          {config.fields.map((field) => (
            <label key={field.name} className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                {field.label}{field.required && <span className="text-rose-500"> *</span>}
              </span>
              {field.type === "textarea" ? (
                <textarea
                  required={field.required}
                  value={form[field.name] || ""}
                  onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))}
                  placeholder={field.placeholder}
                  rows={3}
                  className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-navy outline-none transition placeholder:text-slate-400 focus:border-purple-300 focus:bg-white focus:ring-4 focus:ring-purple-50"
                />
              ) : field.type === "select" ? (
                <select
                  required={field.required}
                  value={form[field.name] || field.options?.[0] || ""}
                  onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-navy outline-none focus:border-purple-300 focus:bg-white focus:ring-4 focus:ring-purple-50"
                >
                  {field.options?.map((option) => <option key={option}>{option}</option>)}
                </select>
              ) : (
                <input
                  required={field.required}
                  type={field.type || "text"}
                  min={field.min}
                  max={field.max}
                  value={form[field.name] || (field.type === "number" ? (field.name === "slideCount" ? "8" : field.name === "duration" ? "45" : field.name === "count" ? (route === "quiz" ? "8" : "6") : "") : "")}
                  onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))}
                  placeholder={field.placeholder}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-navy outline-none transition placeholder:text-slate-400 focus:border-purple-300 focus:bg-white focus:ring-4 focus:ring-purple-50"
                />
              )}
            </label>
          ))}
          <button type="submit" disabled={generating} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#315BD6] px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#254BC0] disabled:cursor-wait disabled:opacity-70">
            {generating ? <LoaderCircle size={17} className="animate-spin" /> : <Sparkles size={17} />}
            {generating ? "Дайындалып жатыр..." : config.title}
          </button>
          {generating && <button type="button" className="ul-button ul-button-secondary w-full" onClick={() => pending.current?.abort()}>Генерацияны тоқтату</button>}
          <p className="text-center text-[11px] leading-5 text-slate-500">
            AI алғашқы нұсқаны дайындайды. Материалды сабақта қолданар алдында деректерді, жауаптар мен оқу мақсаттарын тексеріңіз.
          </p>
        </form>

        <section className="min-w-0">
          {sections.length === 0 ? (
            <div className="dashboard-card flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-50 text-3xl">{config.icon}</div>
              <h2 className="text-lg font-bold text-navy">Нәтиже осы жерде көрсетіледі</h2>
              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">Форманы толтырып, «{config.title}» батырмасын басыңыз. Дайын материалды өңдеп, сақтай аласыз.</p>
            </div>
          ) : (
            <div className="dashboard-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 sm:p-6">
                <div>
                  <p className="text-xs font-semibold text-purple-600">{config.type} · Өңдеуге болады</p>
                  <h2 className="mt-1 text-lg font-bold text-navy">{projectTitle}</h2>
                </div>
                <div className="flex flex-wrap gap-2 no-print">
                  <button type="button" onClick={() => void handleSave()} className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-3 py-2 text-xs font-bold text-white hover:bg-purple-700"><Save size={14} /> Сақтау</button>
                  <button type="button" onClick={handleCopy} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Clipboard size={14} /> Көшіру</button>
                  <button type="button" disabled={exporting} onClick={downloadDocx} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"><Download size={14} /> DOCX</button>
                  {route === "presentation" && <button type="button" disabled={exporting} onClick={downloadPptx} className="inline-flex items-center gap-1.5 rounded-lg border border-[#C6CEC0] px-3 py-2 text-xs font-semibold text-[#315BD6] hover:bg-[#EDF2FF] disabled:opacity-60"><Presentation size={14} /> PPTX</button>}
                  <button type="button" disabled={exporting} onClick={downloadPdf} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"><FileDown size={14} /> PDF</button>
                  <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Printer size={14} /> Басып шығару</button>
                </div>
              </div>
              <div ref={pdfRef} className="p-4 sm:p-6">
                <h3 className="mb-4 text-center text-lg font-bold text-emerald-900">{projectTitle}</h3>
              {isPlanner ? (
                <div className="overflow-x-auto p-4 sm:p-6">
                  <table className="w-full min-w-[560px] border-collapse text-left">
                    <thead><tr className="bg-purple-50 text-xs font-bold uppercase tracking-wide text-purple-800"><th className="w-[30%] border border-purple-100 p-3">Сабақ кезеңі</th><th className="border border-purple-100 p-3">Мұғалім мен оқушы әрекеті · өңдеуге болады</th></tr></thead>
                    <tbody>{sections.map((section, index) => <tr key={`${section.title}-${index}`} className="align-top"><th className="border border-slate-200 bg-slate-50 p-3 text-sm font-semibold text-navy">{section.title}</th><td className="border border-slate-200 p-2"><textarea aria-label={`${section.title} мазмұны`} value={section.content} onChange={(event) => updateSection(index, event.target.value)} rows={Math.max(3, section.content.split("\n").length)} className="w-full resize-y rounded-lg p-2 text-sm leading-6 text-slate-600 outline-none focus:bg-purple-50/40" /></td></tr>)}</tbody>
                  </table>
                </div>
              ) : (
                <div className="space-y-3">
                  {sections.map((section, index) => (
                    <article key={`${section.title}-${index}`} className="export-section rounded-xl border border-slate-100 p-4 sm:p-5">
                      <h3 className="mb-2 text-sm font-bold text-navy">{section.title}</h3>
                      <textarea aria-label={`${section.title} мазмұны`} value={section.content} onChange={(event) => updateSection(index, event.target.value)} rows={Math.max(4, section.content.split("\n").length)} className="w-full resize-y rounded-lg p-2 text-sm leading-6 text-slate-600 outline-none focus:bg-purple-50/40" />
                    </article>
                  ))}
                </div>
              )}
              </div>
              <div className="flex items-center gap-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-400 no-print"><FileText size={14} /> Өзгерістерді жоғалтпау үшін сақтаңыз.</div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
