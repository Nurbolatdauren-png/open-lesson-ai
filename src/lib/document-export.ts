import {
  AlignmentType,
  BorderStyle,
  Document as WordDocument,
  Footer,
  HeadingLevel,
  Packer,
  Paragraph,
  SimpleField,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import type { LessonPlanDocument, OpenLessonDocument } from "@/lib/education";
import type { ProjectSection } from "@/lib/projects";
import { BRAND_NAME } from "@/config/brand";

type LessonDocument = LessonPlanDocument | OpenLessonDocument;
type PdfCloneDocument = {
  createElement: (tagName: string) => HTMLStyleElement;
  head: HTMLHeadElement;
};

const border = { style: BorderStyle.SINGLE, size: 1, color: "D7DFD7" };
const borders = { top: border, bottom: border, left: border, right: border };
const metadataRows = (document: LessonDocument) => {
  const rows = [
    ["Пән", document.subject],
    ["Бөлім", document.documentType === "ҚМЖ" ? document.section : document.format],
    ["Күні", document.date],
    ["Педагогтің аты-жөні", document.teacher],
    [document.educationType && document.educationType !== "school" ? "Курс" : "Сынып", `${document.grade}${document.educationType && document.educationType !== "school" ? "-курс" : "-сынып"}`],
    ["Қатысқан оқушылар", String(document.studentCount)],
    ["Қатыспаған оқушылар", "____"],
    ["Сабақтың тақырыбы", document.documentType === "ҚМЖ" ? document.title.replace("Қысқа мерзімді жоспар: ", "") : document.topic],
    ["Оқу бағдарламасына сәйкес оқу мақсаттары", document.learningObjective],
    ["Сабақтың мақсаты", document.lessonObjective],
  ];
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: [2600, 8000],
    rows: rows.map(([label, value]) => new TableRow({
      children: [
        new TableCell({
          width: { size: 2600, type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          shading: { fill: "F3F6F2" },
          borders,
          children: [new Paragraph({ children: [new TextRun({ text: label, bold: true, font: "Arial", size: 18 })] })],
        }),
        new TableCell({
          width: { size: 8000, type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          borders,
          children: [new Paragraph({ children: [new TextRun({ text: value || "—", font: "Arial", size: 18 })] })],
        }),
      ],
    })),
  });
};

function stageTable(document: LessonDocument) {
  const header = ["Сабақтың кезеңі / уақыт", "Педагогтің әрекеті", "Оқушының әрекеті", "Бағалау"];
  const rows = [
    new TableRow({
      tableHeader: true,
      children: header.map((text, index) => new TableCell({
        width: { size: [1800, 3500, 3500, 1800][index], type: WidthType.DXA },
        shading: { fill: "E8F0E7" },
        verticalAlign: VerticalAlign.CENTER,
        borders,
        children: [new Paragraph({ children: [new TextRun({ text, bold: true, font: "Arial", size: 17 })] })],
      })),
    }),
    ...document.stages.map((stage) => new TableRow({
      cantSplit: true,
      children: [
        `${stage.phase}\n${stage.title}\n${stage.minutes} минут`,
        stage.teacherAction,
        stage.studentAction,
        [
          stage.assessment,
          stage.descriptors ? `Дескрипторлар: ${stage.descriptors}` : "",
          stage.differentiation ? `Саралау: ${stage.differentiation}` : "",
          stage.reflection ? `Рефлексия: ${stage.reflection}` : "",
          stage.resources ? `Ресурстар: ${stage.resources}` : "",
        ].filter(Boolean).join("\n"),
      ].map((text, index) => new TableCell({
        width: { size: [1800, 3500, 3500, 1800][index], type: WidthType.DXA },
        verticalAlign: VerticalAlign.TOP,
        borders,
        margins: { top: 90, bottom: 90, left: 100, right: 100 },
        children: text.split("\n").map((line) => new Paragraph({
          spacing: { after: 60 },
          children: [new TextRun({ text: line, font: "Arial", size: index === 0 ? 16 : 15 })],
        })),
      })),
    })),
  ];
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: [1800, 3500, 3500, 1800],
    rows,
  });
}

export async function createLessonDocx(document: LessonDocument) {
  const doc = new WordDocument({
    creator: document.teacher,
    title: document.title,
    description: `${BRAND_NAME} — Қысқа мерзімді жоспар`,
    sections: [{
      properties: {
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 720, right: 650, bottom: 720, left: 650 },
        },
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({ text: `${BRAND_NAME} · `, font: "Arial", size: 16, color: "68736A" }),
              new SimpleField("PAGE"),
            ],
          })],
        }),
      },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 180 },
          children: [new TextRun({ text: document.documentType === "ҚМЖ" ? "ҚЫСҚА МЕРЗІМДІ ЖОСПАР" : "АШЫҚ САБАҚ ЖОСПАРЫ", bold: true, font: "Arial", size: 28, color: "245B43" })],
        }),
        metadataRows(document),
        new Paragraph({ text: "Сабақтың барысы", heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 } }),
        stageTable(document),
        new Paragraph({
          spacing: { before: 180 },
          children: [new TextRun({ text: document.sourceNotice, italics: true, font: "Arial", size: 16, color: "59675D" })],
        }),
      ],
    }],
  });
  return Packer.toBlob(doc);
}

export async function createSectionsDocx(title: string, subject: string, sections: ProjectSection[]) {
  const children = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 160 },
      children: [new TextRun({ text: title, bold: true, font: "Arial", size: 28, color: "245B43" })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 300 },
      children: [new TextRun({ text: subject, font: "Arial", size: 20, color: "59675D" })],
    }),
    ...sections.flatMap((section) => [
      new Paragraph({
        text: section.title,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 180, after: 80 },
      }),
      ...section.content.split("\n").map((line) => new Paragraph({
        spacing: { after: 80 },
        children: [new TextRun({ text: line || " ", font: "Arial", size: 20 })],
      })),
    ]),
  ];
  return Packer.toBlob(new WordDocument({
    creator: BRAND_NAME,
    title,
    description: `${BRAND_NAME} — Оқу материалы`,
    sections: [{
      properties: {
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 850, right: 850, bottom: 850, left: 850 },
        },
      },
      children,
    }],
  }));
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  window.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function preparePdfClone(clonedDocument: PdfCloneDocument) {
  const style = clonedDocument.createElement("style");
  style.textContent = `
    * { color: #17231B !important; border-color: #D7DFD7 !important; box-shadow: none !important; text-shadow: none !important; }
    .a4-document { background: #FFFFFF !important; }
    .a4-document h1, .a4-document h2, .a4-document h3 { color: #245B43 !important; }
    .a4-document th { background: #F3F6F2 !important; }
    .a4-document .lesson-table thead th { background: #E8F0E7 !important; }
    .a4-document .document-notice, .a4-document small, .a4-document th span { color: #59675D !important; }
    .export-section { background: #FFFFFF !important; }
    .export-section h3 { color: #245B43 !important; }
    textarea, input, select { color: #17231B !important; background: #FFFFFF !important; border-color: #D7DFD7 !important; }
  `;
  clonedDocument.head.append(style);
}
