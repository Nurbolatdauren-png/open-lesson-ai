"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Eye, FileDown, Printer } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { createLessonDocx, preparePdfClone, saveBlob } from "@/lib/document-export";
import type { LessonPlanDocument, OpenLessonDocument } from "@/lib/education";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Card } from "@/components/ui/feedback";

type LessonDocument = LessonPlanDocument | OpenLessonDocument;

export default function DocumentViewer({ document }: { document: LessonDocument }) {
  const pdfRef = useRef<HTMLDivElement>(null);
  const docxPreviewRef = useRef<HTMLDivElement>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState<"docx" | "pdf" | "preview" | null>(null);
  const { notify, locale } = useApp();
  const text = translations[locale];
  const g = text.generator;
  const isRu = locale === "ru";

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
    }).catch(() => notify(g.docxFailed));
    return () => { active = false; };
  }, [previewOpen, previewBlob, notify, g.docxFailed]);

  async function makeDocx(openPreview: boolean) {
    setBusy(openPreview ? "preview" : "docx");
    try {
      const blob = await createLessonDocx(document);
      if (openPreview) {
        setPreviewBlob(blob);
        setPreviewOpen(true);
      } else {
        saveBlob(blob, safeFilename(document.title, "docx"));
        notify(g.docxReady);
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : g.docxFailed);
    } finally {
      setBusy(null);
    }
  }

  async function downloadPdf() {
    if (!pdfRef.current) {
      notify(g.pdfViewMissing);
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
      notify(g.pdfReady);
    } catch {
      notify(g.pdfFailed);
    } finally {
      setBusy(null);
    }
  }

  const labels = isRu
    ? {
      planTitle: document.documentType === "ҚМЖ" ? "Краткосрочный план" : "План открытого урока",
      subject: "Предмет", grade: "Класс", course: "Курс",
      sectionFormat: "Раздел / формат", date: "Дата", teacher: "Педагог", students: "Учеников",
      topic: "Тема урока", learningGoal: "Цель обучения", lessonGoal: "Цель урока",
      flow: "Ход урока", stageTime: "Этап / время", teacherAction: "Действия педагога",
      studentAction: "Действия ученика", assessment: "Оценивание", resources: "Ресурсы",
      descriptors: "Дескрипторы", differentiation: "Дифференциация", reflection: "Рефлексия",
      minutes: "мин", preview: "Просмотр Word", previewTitle: "Предпросмотр документа Word",
      classSuffix: "-й класс", courseSuffix: "-й курс",
    }
    : {
      planTitle: document.documentType === "ҚМЖ" ? "Қысқа мерзімді жоспар" : "Ашық сабақ жоспары",
      subject: "Пән", grade: "Сынып", course: "Курс",
      sectionFormat: "Бөлім / формат", date: "Күні", teacher: "Педагог", students: "Оқушы саны",
      topic: "Сабақ тақырыбы", learningGoal: "Оқу мақсаты", lessonGoal: "Сабақ мақсаты",
      flow: "Сабақтың барысы", stageTime: "Сабақ кезеңі / уақыт", teacherAction: "Педагогтің әрекеті",
      studentAction: "Оқушының әрекеті", assessment: "Бағалау", resources: "Ресурстар",
      descriptors: "Дескрипторлар", differentiation: "Саралау", reflection: "Рефлексия",
      minutes: "минут", preview: "Word алдын ала қарау", previewTitle: "Word құжатының алдын ала қарауы",
      classSuffix: "-сынып", courseSuffix: "-курс",
    };

  const notSchool = document.educationType && document.educationType !== "school";

  return (
    <>
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap gap-2 no-print">
          <Button size="sm" loading={busy === "docx"} disabled={busy !== null} onClick={() => void makeDocx(false)} icon={<Download size={14} />}>
            DOCX
          </Button>
          <Button size="sm" variant="outline" loading={busy === "preview"} disabled={busy !== null} onClick={() => void makeDocx(true)} icon={<Eye size={14} />}>
            {labels.preview}
          </Button>
          <Button size="sm" variant="outline" loading={busy === "pdf"} disabled={busy !== null} onClick={() => void downloadPdf()} icon={<FileDown size={14} />}>
            PDF
          </Button>
          <IconButton label={text.common.print} size="sm" bordered onClick={() => window.print()}>
            <Printer size={15} />
          </IconButton>
        </div>

        <div className="overflow-x-auto rounded-[10px]">
          <div ref={pdfRef} className="a4-document">
            <header className="a4-document__header">
              <h2>{labels.planTitle}</h2>
              <p>{document.title}</p>
            </header>
            <table className="document-meta">
              <tbody>
                <tr>
                  <th>{labels.subject}</th><td>{document.subject}</td>
                  <th>{notSchool ? labels.course : labels.grade}</th>
                  <td>{document.grade}{notSchool ? labels.courseSuffix : labels.classSuffix}</td>
                </tr>
                <tr>
                  <th>{labels.sectionFormat}</th>
                  <td>{document.documentType === "ҚМЖ" ? document.section : document.format}</td>
                  <th>{labels.date}</th><td>{document.date}</td>
                </tr>
                <tr>
                  <th>{labels.teacher}</th><td>{document.teacher}</td>
                  <th>{labels.students}</th><td>{document.studentCount}</td>
                </tr>
                <tr>
                  <th>{labels.topic}</th>
                  <td colSpan={3}>{document.documentType === "ҚМЖ" ? document.title.replace("Қысқа мерзімді жоспар: ", "") : document.topic}</td>
                </tr>
                <tr><th>{labels.learningGoal}</th><td colSpan={3}>{document.learningObjective}</td></tr>
                <tr><th>{labels.lessonGoal}</th><td colSpan={3}>{document.lessonObjective}</td></tr>
              </tbody>
            </table>
            <h3 className="document-section-title">{labels.flow} · {document.duration} {labels.minutes}</h3>
            <table className="lesson-table">
              <thead>
                <tr>
                  <th>{labels.stageTime}</th>
                  <th>{labels.teacherAction}</th>
                  <th>{labels.studentAction}</th>
                  <th>{labels.assessment}</th>
                </tr>
              </thead>
              <tbody>
                {document.stages.map((stage, index) => (
                  <tr className="lesson-row" key={`${stage.title}-${index}`}>
                    <th>{stage.phase}<br />{stage.title}<br /><span>{stage.minutes} {labels.minutes}</span></th>
                    <td>{stage.teacherAction}<br /><small>{labels.resources}: {stage.resources}</small></td>
                    <td>{stage.studentAction}</td>
                    <td>
                      {stage.assessment}
                      {stage.descriptors && <><br /><small>{labels.descriptors}: {stage.descriptors}</small></>}
                      {stage.differentiation && <><br /><small>{labels.differentiation}: {stage.differentiation}</small></>}
                      {stage.reflection && <><br /><small>{labels.reflection}: {stage.reflection}</small></>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="document-notice">{document.sourceNotice}</p>
          </div>
        </div>
      </Card>

      <Dialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={labels.previewTitle}
        description={`A4 · ${document.title}`}
        closeLabel={text.common.close}
        size="lg"
      >
        <div ref={docxPreviewRef} className="docx-preview-area min-h-96 overflow-x-auto rounded-[10px] p-2 sm:p-4" />
      </Dialog>
    </>
  );
}

function safeFilename(title: string, extension: "docx" | "pdf") {
  const base = title.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-").trim() || "ustazlab";
  return `${base}.${extension}`;
}
