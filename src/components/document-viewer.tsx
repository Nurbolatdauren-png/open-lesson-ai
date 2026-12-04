"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Eye, FileDown, LoaderCircle, X } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { createLessonDocx, preparePdfClone, saveBlob } from "@/lib/document-export";
import type { LessonPlanDocument, OpenLessonDocument } from "@/lib/education";

type LessonDocument = LessonPlanDocument | OpenLessonDocument;

export default function DocumentViewer({ document }: { document: LessonDocument }) {
  const pdfRef = useRef<HTMLDivElement>(null);
  const docxPreviewRef = useRef<HTMLDivElement>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState<"docx" | "pdf" | "preview" | null>(null);
  const { notify } = useApp();

  useEffect(() => {
    if (!previewOpen || !previewBlob || !docxPreviewRef.current) return;
    let active = true;
    previewBlob.arrayBuffer().then(async (buffer) => {
      const { renderAsync } = await import("docx-preview");
      if (active && docxPreviewRef.current) {
        docxPreviewRef.current.replaceChildren();
        await renderAsync(buffer, docxPreviewRef.current, undefined, {
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          breakPages: true,
          renderHeaders: true,
          renderFooters: true,
        });
      }
    }).catch(() => notify("DOCX алдын ала қарауын ашу мүмкін болмады."));
    return () => {
      active = false;
    };
  }, [previewOpen, previewBlob, notify]);

  async function makeDocx(openPreview: boolean) {
    setBusy(openPreview ? "preview" : "docx");
    try {
      const blob = await createLessonDocx(document);
      if (openPreview) {
        setPreviewBlob(blob);
        setPreviewOpen(true);
      } else {
        saveBlob(blob, safeFilename(document.title, "docx"));
        notify("DOCX құжаты жүктелді.");
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "DOCX құжатын жасау мүмкін болмады.");
    } finally {
      setBusy(null);
    }
  }

  async function downloadPdf() {
    if (!pdfRef.current) {
      notify("PDF жасауға арналған құжат көрінісі табылмады.");
      return;
    }
    setBusy("pdf");
    try {
      const { default: html2pdf } = await import("html2pdf.js");
      await html2pdf()
        .set({
          margin: [12, 10, 14, 10],
          filename: safeFilename(document.title, "pdf"),
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", onclone: preparePdfClone },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
          pagebreak: { mode: ["css", "legacy"], avoid: [".lesson-row", "thead"] },
        })
        .from(pdfRef.current)
        .save();
      notify("PDF құжаты жүктелді.");
    } catch {
      notify("PDF жасау мүмкін болмады. Құжатты басып шығару терезесі арқылы сақтап көріңіз.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <section className="space-y-4">
        <div className="flex flex-wrap gap-2 no-print">
          <button type="button" disabled={busy !== null} onClick={() => makeDocx(false)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">
            {busy === "docx" ? <LoaderCircle size={15} className="animate-spin" /> : <Download size={15} />} DOCX жүктеу
          </button>
          <button type="button" disabled={busy !== null} onClick={() => makeDocx(true)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            {busy === "preview" ? <LoaderCircle size={15} className="animate-spin" /> : <Eye size={15} />} Word алдын ала қарау
          </button>
          <button type="button" disabled={busy !== null} onClick={downloadPdf} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            {busy === "pdf" ? <LoaderCircle size={15} className="animate-spin" /> : <FileDown size={15} />} PDF жүктеу
          </button>
          <button type="button" onClick={() => window.print()} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 no-print">Басып шығару</button>
        </div>

        <div className="overflow-x-auto rounded-xl">
        <div ref={pdfRef} className="a4-document">
          <header className="a4-document__header">
            <h2>{document.documentType === "ҚМЖ" ? "Қысқа мерзімді жоспар" : "Ашық сабақ жоспары"}</h2>
            <p>{document.title}</p>
          </header>
          <table className="document-meta">
            <tbody>
              <tr><th>Пән</th><td>{document.subject}</td><th>{document.educationType && document.educationType !== "school" ? "Курс" : "Сынып"}</th><td>{document.grade}{document.educationType && document.educationType !== "school" ? "-курс" : "-сынып"}</td></tr>
              <tr><th>Бөлім / формат</th><td>{document.documentType === "ҚМЖ" ? document.section : document.format}</td><th>Күні</th><td>{document.date}</td></tr>
              <tr><th>Педагог</th><td>{document.teacher}</td><th>Оқушы саны</th><td>{document.studentCount}</td></tr>
              <tr><th>Сабақ тақырыбы</th><td colSpan={3}>{document.documentType === "ҚМЖ" ? document.title.replace("Қысқа мерзімді жоспар: ", "") : document.topic}</td></tr>
              <tr><th>Оқу мақсаты</th><td colSpan={3}>{document.learningObjective}</td></tr>
              <tr><th>Сабақ мақсаты</th><td colSpan={3}>{document.lessonObjective}</td></tr>
            </tbody>
          </table>
          <h3 className="document-section-title">Сабақтың барысы · {document.duration} минут</h3>
          <table className="lesson-table">
            <thead><tr><th>Сабақ кезеңі / уақыт</th><th>Педагогтің әрекеті</th><th>Оқушының әрекеті</th><th>Бағалау</th></tr></thead>
            <tbody>{document.stages.map((stage, index) => (
              <tr className="lesson-row" key={`${stage.title}-${index}`}>
                <th>{stage.phase}<br />{stage.title}<br /><span>{stage.minutes} минут</span></th>
                <td>{stage.teacherAction}<br /><small>Ресурстар: {stage.resources}</small></td>
                <td>{stage.studentAction}</td>
                <td>{stage.assessment}</td>
              </tr>
            ))}</tbody>
          </table>
          <p className="document-notice">{document.sourceNotice}</p>
        </div>
        </div>
      </section>

      {previewOpen && (
        <div className="app-overlay fixed inset-0 z-[90] overflow-y-auto p-3 sm:p-8" role="dialog" aria-modal="true" aria-label="DOCX құжатын алдын ала қарау">
          <div className="app-modal-panel mx-auto max-w-[1050px] overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white p-4">
              <div><h2 className="font-bold text-slate-900">Word құжатының алдын ала қарауы</h2><p className="text-xs text-slate-500">A4 · {document.title}</p></div>
              <button type="button" onClick={() => setPreviewOpen(false)} aria-label="Алдын ала қарауды жабу" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={20} /></button>
            </div>
            <div ref={docxPreviewRef} className="docx-preview-area min-h-96 p-4 sm:p-8" />
          </div>
        </div>
      )}
    </>
  );
}

function safeFilename(title: string, extension: "docx" | "pdf") {
  const base = title.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-").trim() || "open-lesson";
  return `${base}.${extension}`;
}
