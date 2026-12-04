import { z } from "zod";
import {
  createLareperImage,
  getAiRuntimeStatus,
  lareperErrorMessage,
  LareperError,
} from "@/lib/ai/lareper";
import { getAiUsageClient, startAiUsage } from "@/lib/ai/rate-limit";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import { logSafeError, supabaseFailureMessage } from "@/lib/supabase/diagnostics";
import { createUserNotification } from "@/lib/supabase/notifications";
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
  if (error) {
    logSafeError("Supabase generated image signed URL failed", error);
    throw new ApiError(supabaseFailureMessage(error, "Сақталған суретке уақытша сілтеме жасау мүмкін болмады."), 503);
  }
  if (!data?.signedUrl) throw new ApiError("Сақталған суретке уақытша сілтеме берілмеді.", 503);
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
    if (error) {
      logSafeError("Supabase generated_assets select failed", error);
      throw new ApiError(supabaseFailureMessage(error, "Сақталған суреттер тізімін алу мүмкін болмады."), 503);
    }
    const assets = await Promise.all((data || []).map((asset) => signedAsset(supabase, asset)));
    return Response.json({ assets });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  let uploadedPath: string | undefined;
  let assetCreated = false;
  try {
    const user = await requireTeacher();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase сервер конфигурациясы бапталмаған.", 503);
    const aiStatus = getAiRuntimeStatus();
    if (!aiStatus.configured) {
      throw new ApiError("Сервердегі Lareper API конфигурациясы (кілт, URL немесе модель) бапталмаған.", 503);
    }
    if (!aiStatus.imageConfigured) {
      throw new ApiError("Сурет жасау үшін Lareper қолдайтын OPENAI_IMAGE_MODEL мәнін серверге енгізіңіз.", 503);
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
    const imageModel = process.env.OPENAI_IMAGE_MODEL?.trim() || "unconfigured";
    const usage = await startAiUsage(supabase, user.id, imageModel, "image_generation", { aspectRatio });

    try {
      const image = await createLareperImage(
        `Қазақстан мұғаліміне арналған, оқу материалында қолдануға жарамды сурет жаса. Стиль: ${style}. Негізгі сипаттама: ${prompt}. Суретте сутаңба болмасын.`,
        aspectRatio,
        AbortSignal.timeout(120_000),
      );
      const mimeType = "image/png";
      const imageData = image.base64;
      if (!mimeExtensions[mimeType]) throw new Error("Сурет моделі қолдау көрсетілетін кескін қайтармады.");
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
      if (uploadError) {
        logSafeError("Supabase generated image upload failed", uploadError);
        throw new ApiError(supabaseFailureMessage(uploadError, "Суретті жеке қоймаға сақтау мүмкін болмады."), 503);
      }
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
          model: image.model,
          metadata: { mimeType, aspectRatio, style, byteLength: bytes.length },
        })
        .select("id, title, prompt, storage_path, metadata, created_at")
        .single();
      if (insertError || !asset) {
        if (insertError) {
          logSafeError("Supabase generated_assets insert failed", insertError);
        }
        const { error: cleanupError } = await supabase.storage.from(imageBucket).remove([storagePath]);
        if (cleanupError) logSafeError("Supabase generated image cleanup failed", cleanupError);
        uploadedPath = undefined;
        throw new ApiError(
          insertError
            ? supabaseFailureMessage(insertError, "Сурет жасалды, бірақ оны жобаға сақтау мүмкін болмады.")
            : "Сурет жасалды, бірақ дерекқор жазбасын қайтару мүмкін болмады.",
          503,
        );
      }

      assetCreated = true;
      uploadedPath = undefined;
      await createUserNotification(supabase, {
        userId: user.id,
        kind: "document_created",
        title: "Оқу суреті дайын",
        body: title,
        href: "/image-generator",
        metadata: { assetId: asset.id, assetType: "image" },
      });
      const result = await signedAsset(supabase, asset);
      const { error: logError } = await getAiUsageClient()
        .from("ai_usage_logs")
        .update({
          status: "complete",
          usage_metadata: { aspectRatio, mimeType, byteLength: bytes.length },
        })
        .eq("id", usage.id)
        .eq("teacher_id", user.id);
      if (logError) {
        logSafeError("Supabase generated image usage update failed", logError);
        throw new ApiError(supabaseFailureMessage(logError, "Сурет сақталды, бірақ AI журналына жазылмады."), 503);
      }
      return Response.json({ asset: result }, { status: 201 });
    } catch (error) {
      const { error: logError } = await getAiUsageClient()
        .from("ai_usage_logs")
        .update({ status: "failed" })
        .eq("id", usage.id)
        .eq("teacher_id", user.id);
      if (logError) logSafeError("Supabase image usage failure update failed", logError);
      if (!assetCreated) {
        await createUserNotification(supabase, {
          userId: user.id,
          kind: "ai_error",
          title: "Суретті жасау сәтсіз аяқталды",
          body: "Сипаттаманы немесе AI баптауын тексеріп, қайта көріңіз.",
          href: "/image-generator",
          metadata: { operation: "image_generation" },
        });
      }
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage.from(imageBucket).remove([uploadedPath]);
        if (cleanupError) logSafeError("Supabase generated image cleanup failed", cleanupError);
      }
      if (error instanceof ApiError) throw error;
      logSafeError("Lareper image generation failed", error);
      if (error instanceof Error && error.message === "Сурет моделі қолдау көрсетілетін кескін қайтармады.") {
        throw new ApiError(error.message, 502);
      }
      if (error instanceof LareperError) {
        throw new ApiError(
          lareperErrorMessage(error, "image"),
          error.status === 402 || error.status === 429 ? error.status : 502,
        );
      }
      const code = error && typeof error === "object" && "status" in error
        ? String(error.status)
        : error && typeof error === "object" && "code" in error && typeof error.code === "string"
          ? error.code
          : null;
      if (code) throw new ApiError(`Lareper сурет генерациясы сәтсіз аяқталды (код: ${code}).`, 502);
      throw new ApiError(lareperErrorMessage(error, "image"), 502);
    }
  } catch (error) {
    return errorResponse(error);
  }
}
