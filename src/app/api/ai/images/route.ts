import { z } from "zod";
import { getGeminiClient, GEMINI_IMAGE_MODEL } from "@/lib/ai/gemini";
import { startAiUsage } from "@/lib/ai/rate-limit";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  prompt: z.string().trim().min(20, "Сурет идеясын кемінде 20 таңбамен сипаттаңыз.").max(3000),
  style: z.enum(["Қазақы ою-өрнек", "Минималистік инфографика", "Акварель", "Реалистік", "Ғылыми иллюстрация"]),
  aspectRatio: z.enum(["1:1", "4:3", "16:9", "9:16"]),
});

const imageBucket = "generated-images";
const maxImageBytes = 10 * 1024 * 1024;
const mimeExtensions: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

function isValidImage(bytes: Buffer, mimeType: string) {
  if (mimeType === "image/png") {
    return bytes.length >= 24
      && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (mimeType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/webp") {
    return bytes.length >= 12
      && bytes.toString("ascii", 0, 4) === "RIFF"
      && bytes.toString("ascii", 8, 12) === "WEBP";
  }
  return false;
}

async function signedAsset(
  supabase: NonNullable<Awaited<ReturnType<typeof getSupabaseServerClient>>>,
  asset: {
    id: string;
    title: string;
    prompt: string;
    storage_path: string;
    metadata: unknown;
    created_at: string;
  },
) {
  const { data, error } = await supabase.storage
    .from(imageBucket)
    .createSignedUrl(asset.storage_path, 60 * 60);
  if (error || !data?.signedUrl) throw new ApiError("Сақталған суретке уақытша сілтеме жасау мүмкін болмады.", 503);
  return { ...asset, url: data.signedUrl };
}

export async function GET() {
  try {
    const user = await requireTeacher();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase сервер конфигурациясы бапталмаған.", 503);
    const { data, error } = await supabase
      .from("generated_assets")
      .select("id, title, prompt, storage_path, metadata, created_at")
      .eq("teacher_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new ApiError("Сақталған суреттер тізімін алу мүмкін болмады.", 503);
    const assets = await Promise.all((data || []).map((asset) => signedAsset(supabase, asset)));
    return Response.json({ assets });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  let uploadedPath: string | undefined;
  try {
    const user = await requireTeacher();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase сервер конфигурациясы бапталмаған.", 503);
    if (!process.env.GEMINI_API_KEY?.trim()) {
      throw new ApiError("Сурет генерациясы үшін серверге GEMINI_API_KEY қосыңыз.", 503);
    }

    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      throw new ApiError("Сұрау JSON пішімінде болуы керек.", 400);
    }
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Сурет сипаттамасын тексеріңіз.", 400);
    const { prompt, style, aspectRatio } = parsed.data;
    const usage = await startAiUsage(supabase, user.id, GEMINI_IMAGE_MODEL, "image_generation", { aspectRatio });

    try {
      const response = await getGeminiClient().models.generateContent({
        model: GEMINI_IMAGE_MODEL,
        contents: `Қазақстан мұғаліміне арналған, оқу материалында қолдануға жарамды сурет жаса. Стиль: ${style}. Негізгі сипаттама: ${prompt}. Суретте мәтін немесе сутаңба болмасын.`,
        config: {
          responseModalities: ["TEXT", "IMAGE"],
          imageConfig: { aspectRatio },
          abortSignal: AbortSignal.timeout(120_000),
        },
      });
      const part = response.candidates?.[0]?.content?.parts?.find((candidate) => candidate.inlineData?.data);
      const mimeType = part?.inlineData?.mimeType || "";
      const imageData = part?.inlineData?.data;
      if (!imageData || !mimeExtensions[mimeType]) {
        throw new Error("Сурет моделі қолдау көрсетілетін кескін қайтармады.");
      }
      const bytes = Buffer.from(imageData, "base64");
      if (bytes.length > maxImageBytes || !isValidImage(bytes, mimeType)) {
        throw new Error("Жасалған суреттің өлшемі немесе файл пішімі жарамсыз.");
      }

      const id = crypto.randomUUID();
      const storagePath = `${user.id}/${id}.${mimeExtensions[mimeType]}`;
      const { error: uploadError } = await supabase.storage
        .from(imageBucket)
        .upload(storagePath, bytes, {
          contentType: mimeType,
          cacheControl: "3600",
          upsert: false,
        });
      if (uploadError) throw new ApiError("Суретті жеке қоймаға сақтау мүмкін болмады. Supabase миграциясын тексеріңіз.", 503);
      uploadedPath = storagePath;

      const title = prompt.length > 180 ? `${prompt.slice(0, 177)}...` : prompt;
      const { data: asset, error: insertError } = await supabase
        .from("generated_assets")
        .insert({
          id,
          teacher_id: user.id,
          asset_type: "image",
          title,
          storage_path: storagePath,
          prompt,
          model: GEMINI_IMAGE_MODEL,
          metadata: { mimeType, aspectRatio, style, byteLength: bytes.length },
        })
        .select("id, title, prompt, storage_path, metadata, created_at")
        .single();
      if (insertError || !asset) {
        const { error: cleanupError } = await supabase.storage.from(imageBucket).remove([storagePath]);
        if (cleanupError) console.error("Generated image cleanup failed:", cleanupError.message);
        uploadedPath = undefined;
        throw new ApiError("Сурет жасалды, бірақ оны жобаға сақтау мүмкін болмады.", 503);
      }

      uploadedPath = undefined;
      const result = await signedAsset(supabase, asset);
      const { error: logError } = await supabase
        .from("ai_usage_logs")
        .update({
          status: "complete",
          usage_metadata: { aspectRatio, mimeType, byteLength: bytes.length },
        })
        .eq("id", usage.id)
        .eq("teacher_id", user.id);
      if (logError) throw new ApiError("Сурет сақталды, бірақ AI журналына жазылмады.", 503);
      return Response.json({ asset: result }, { status: 201 });
    } catch (error) {
      const { error: logError } = await supabase
        .from("ai_usage_logs")
        .update({ status: "failed" })
        .eq("id", usage.id)
        .eq("teacher_id", user.id);
      if (logError) console.error("Failed to update AI usage log:", logError.message);
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage.from(imageBucket).remove([uploadedPath]);
        if (cleanupError) console.error("Generated image cleanup failed:", cleanupError.message);
      }
      if (error instanceof ApiError) throw error;
      const message = error instanceof Error ? error.message : "Сурет генерациясы сәтсіз аяқталды.";
      console.error("Gemini image generation failed:", message);
      throw new ApiError("Сурет жасалмады. API кілтін, модель қолжетімділігін және Supabase миграциясын тексеріңіз.", 502);
    }
  } catch (error) {
    return errorResponse(error);
  }
}
