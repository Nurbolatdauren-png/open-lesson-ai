import PptxGenJS from "pptxgenjs";
import type { ProjectSection } from "@/lib/projects";
import { BRAND_NAME } from "@/config/brand";

type PresentationInput = {
  title: string;
  subject: string;
  grade: string;
  sections: ProjectSection[];
};

function extractBlock(content: string, label: string, nextLabel?: string) {
  const start = content.indexOf(`${label}:`);
  if (start < 0) return "";
  const valueStart = start + label.length + 1;
  const end = nextLabel ? content.indexOf(`${nextLabel}:`, valueStart) : -1;
  return content.slice(valueStart, end < 0 ? undefined : end).trim();
}

function addFooter(pptx: PptxGenJS, slide: PptxGenJS.Slide, number: number, total: number) {
  slide.addShape(pptx.ShapeType.line, {
    x: 0.65,
    y: 7.02,
    w: 12.03,
    h: 0,
    line: { color: "E4E7E0", width: 1 },
  });
  slide.addText(BRAND_NAME, {
    x: 0.66,
    y: 7.09,
    w: 2.4,
    h: 0.18,
    fontFace: "Arial",
    fontSize: 8,
    bold: true,
    color: "78866A",
    margin: 0,
  });
  slide.addText(`${number} / ${total}`, {
    x: 11.6,
    y: 7.09,
    w: 1.05,
    h: 0.18,
    fontFace: "Arial",
    fontSize: 8,
    color: "777D75",
    align: "right",
    margin: 0,
  });
}

function addContentSlide(
  pptx: PptxGenJS,
  input: PresentationInput,
  section: ProjectSection,
  index: number,
  total: number,
) {
  const slide = pptx.addSlide();
  slide.background = { color: "F6F7F4" };
  const body = extractBlock(section.content, "Мәтіні", "Сурет идеясы") || section.content;
  const visual = extractBlock(section.content, "Сурет идеясы", "Қорытындысы");
  const conclusion = extractBlock(section.content, "Қорытындысы");
  const layout = index % 3;

  slide.addText(`${input.subject} · ${input.grade}-сынып`, {
    x: 0.7,
    y: 0.45,
    w: 8,
    h: 0.25,
    fontFace: "Arial",
    fontSize: 10,
    bold: true,
    color: "78866A",
    charSpacing: 0.4,
    margin: 0,
  });

  if (layout === 0) {
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.7,
      y: 1.05,
      w: 0.08,
      h: 4.95,
      line: { color: "244B36", transparency: 100 },
      fill: { color: "244B36" },
    });
    slide.addText(section.title.replace(/^Слайд \d+:\s*/, ""), {
      x: 1.02,
      y: 1.0,
      w: 10.9,
      h: 0.72,
      fontFace: "Arial",
      fontSize: 27,
      bold: true,
      color: "252923",
      margin: 0,
      breakLine: false,
      fit: "shrink",
    });
    slide.addText(body, {
      x: 1.04,
      y: 2.05,
      w: 7.35,
      h: 3.2,
      fontFace: "Arial",
      fontSize: 18,
      color: "343A33",
      breakLine: false,
      fit: "shrink",
      valign: "middle",
      margin: 0.08,
      paraSpaceAfter: 12,
    });
    if (visual) {
      slide.addText("ВИЗУАЛ ИДЕЯСЫ", {
        x: 8.82,
        y: 2.1,
        w: 3.7,
        h: 0.25,
        fontFace: "Arial",
        fontSize: 9,
        bold: true,
        color: "78866A",
        charSpacing: 0.5,
        margin: 0,
      });
      slide.addText(visual, {
        x: 8.82,
        y: 2.5,
        w: 3.5,
        h: 1.7,
        fontFace: "Arial",
        fontSize: 14,
        color: "596158",
        valign: "top",
        breakLine: false,
        fit: "shrink",
        margin: 0,
      });
    }
  } else if (layout === 1) {
    slide.addText(section.title.replace(/^Слайд \d+:\s*/, ""), {
      x: 0.72,
      y: 1.05,
      w: 11.9,
      h: 0.72,
      fontFace: "Arial",
      fontSize: 26,
      bold: true,
      color: "244B36",
      margin: 0,
      fit: "shrink",
    });
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.72,
      y: 2.05,
      w: 7.5,
      h: 3.55,
      line: { color: "E4E7E0", width: 1 },
      fill: { color: "FFFFFF" },
    });
    slide.addText(body, {
      x: 1.02,
      y: 2.35,
      w: 6.9,
      h: 2.95,
      fontFace: "Arial",
      fontSize: 17,
      color: "343A33",
      valign: "middle",
      breakLine: false,
      fit: "shrink",
      margin: 0.05,
    });
    slide.addText("НЕГІЗГІ ТҰЖЫРЫМ", {
      x: 8.7,
      y: 2.1,
      w: 3.6,
      h: 0.25,
      fontFace: "Arial",
      fontSize: 9,
      bold: true,
      color: "78866A",
      charSpacing: 0.5,
      margin: 0,
    });
    slide.addText(conclusion || visual || "Тақырыпты оқу мақсатына сәйкестендіріп талқылаңыз.", {
      x: 8.7,
      y: 2.55,
      w: 3.65,
      h: 2.2,
      fontFace: "Arial",
      fontSize: 17,
      bold: true,
      color: "252923",
      valign: "top",
      breakLine: false,
      fit: "shrink",
      margin: 0,
    });
  } else {
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.72,
      y: 1.0,
      w: 11.9,
      h: 0.08,
      line: { color: "78866A", transparency: 100 },
      fill: { color: "78866A" },
    });
    slide.addText(section.title.replace(/^Слайд \d+:\s*/, ""), {
      x: 0.72,
      y: 1.35,
      w: 11.9,
      h: 0.72,
      fontFace: "Arial",
      fontSize: 26,
      bold: true,
      color: "252923",
      margin: 0,
      fit: "shrink",
    });
    slide.addText(body, {
      x: 0.75,
      y: 2.45,
      w: 7.2,
      h: 2.85,
      fontFace: "Arial",
      fontSize: 18,
      color: "343A33",
      valign: "middle",
      breakLine: false,
      fit: "shrink",
      margin: 0,
    });
    slide.addShape(pptx.ShapeType.rect, {
      x: 8.6,
      y: 2.55,
      w: 3.9,
      h: 2.3,
      line: { color: "D7DED2", width: 1 },
      fill: { color: "EDF1E9" },
    });
    slide.addText(conclusion || visual || "Тақырыптың негізгі идеясын бір сөйлеммен тұжырымдаңыз.", {
      x: 8.92,
      y: 2.9,
      w: 3.25,
      h: 1.55,
      fontFace: "Arial",
      fontSize: 15,
      bold: true,
      color: "244B36",
      valign: "middle",
      breakLine: false,
      fit: "shrink",
      margin: 0,
    });
  }

  addFooter(pptx, slide, index + 1, total);
  return slide;
}

export async function createPresentationPptx(input: PresentationInput) {
  if (!input.sections.length) throw new Error("Экспортқа арналған слайдтар жоқ.");
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = BRAND_NAME;
  pptx.subject = input.subject;
  pptx.title = input.title;
  pptx.theme = {
    headFontFace: "Arial",
    bodyFontFace: "Arial",
  };

  input.sections.forEach((section, index) =>
    addContentSlide(pptx, input, section, index, input.sections.length),
  );
  const output = await pptx.write({ outputType: "arraybuffer" });
  if (!(output instanceof ArrayBuffer)) throw new Error("PPTX файлы жарамсыз түрде жасалды.");
  return output;
}
