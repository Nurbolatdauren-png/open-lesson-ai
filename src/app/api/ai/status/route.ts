import {
  getAiRuntimeStatus,
  lareperErrorMessage,
  LareperError,
  verifyLareperConnection,
} from "@/lib/ai/lareper";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";

export async function GET() {
  const ai = getAiRuntimeStatus();
  return Response.json({
    aiConfigured: ai.configured,
    aiProvider: ai.provider,
    aiModel: ai.model,
    imageGenerationConfigured: ai.imageConfigured,
    supabaseConfigured: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    ),
  });
}

export async function POST() {
  try {
    await requireTeacher();
    const result = await verifyLareperConnection();
    if (!result.modelAvailable) {
      return Response.json({
        ...result,
        message: `Lareper /models жауабында «${result.model}» моделі жоқ.`,
      }, { status: 422 });
    }
    return Response.json({
      ...result,
      message: `Lareper API қосылымы сәтті. «${result.model}» моделі /models тізімінде бар.`,
    });
  } catch (error) {
    if (error instanceof LareperError) {
      return Response.json({ error: lareperErrorMessage(error, "models") }, { status: error.status });
    }
    if (error instanceof ApiError) return errorResponse(error);
    return Response.json({
      error: error instanceof Error ? error.message : "Lareper API қосылымын тексеру мүмкін болмады.",
    }, { status: 503 });
  }
}
