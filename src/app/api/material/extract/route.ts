import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import mammoth from "mammoth";
import { errorResponse, requireUser } from "@/lib/supabase/auth";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 12 * 1024 * 1024;
const MAX_TEXT_LENGTH = 50_000;

export async function POST(request: Request) {
  try {
    await requireUser();
  } catch (error) {
    return errorResponse(error);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Файлды оқу мүмкін болмады." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "DOCX немесе PDF файлын таңдаңыз." }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    return Response.json({ error: "Файл бос немесе өлшемі 12 МБ-тан үлкен." }, { status: 413 });
  }

  const extension = file.name.split(".").pop()?.toLocaleLowerCase("en");
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let text: string;
    if (extension === "docx") {
      const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
      text = result.value;
    } else if (extension === "pdf") {
      const loadingTask = getDocument({ data: bytes, useSystemFonts: true });
      const pdf = await loadingTask.promise;
      if (pdf.numPages > 100) {
        await loadingTask.destroy();
        return Response.json({ error: "PDF құжатында 100 беттен артық болмауы керек." }, { status: 413 });
      }
      const pages: string[] = [];
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        pages.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
      }
      await loadingTask.destroy();
      text = pages.join("\n\n");
    } else {
      return Response.json({ error: "Тек DOCX және PDF файлдарын жүктеуге болады." }, { status: 415 });
    }

    const normalized = text.replace(/\u0000/g, "").replace(/[ \t]+/g, " ").trim();
    if (!normalized) {
      return Response.json({ error: "Файлдан мәтін табылмады. Сканерленген PDF орнына мәтіні танылатын файл жүктеңіз." }, { status: 422 });
    }
    return Response.json({
      text: normalized.slice(0, MAX_TEXT_LENGTH),
      name: file.name,
      truncated: normalized.length > MAX_TEXT_LENGTH,
      characterCount: Math.min(normalized.length, MAX_TEXT_LENGTH),
    });
  } catch (error) {
    console.error("Material extraction failed:", error);
    return Response.json({ error: "Файл мазмұнын оқу мүмкін болмады. Құжатты ашып, қайта сақтап көріңіз." }, { status: 422 });
  }
}
