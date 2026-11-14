import { z } from "zod";
import { createPresentationPptx } from "@/lib/presentations/pptx";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";

export const runtime = "nodejs";

const requestSchema = z.object({
  title: z.string().trim().min(1).max(180),
  subject: z.string().trim().min(1).max(100),
  grade: z.string().trim().min(1).max(20),
  sections: z.array(z.object({
    title: z.string().trim().min(1).max(160),
    content: z.string().trim().min(1).max(10000),
  })).min(3).max(20),
});

export async function POST(request: Request) {
  try {
    await requireTeacher();
    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      throw new ApiError("Сұрау JSON пішімінде болуы керек.", 400);
    }
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Презентация деректерін тексеріңіз.", 400);
    const bytes = await createPresentationPptx(parsed.data);
    const filename = `${parsed.data.title.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-") || "presentation"}.pptx`;
    return new Response(bytes, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
