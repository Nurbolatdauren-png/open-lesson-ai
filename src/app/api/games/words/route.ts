import { getAiRuntimeStatus } from "@/lib/ai/lareper";
import { getAiUsageClient, startAiUsage } from "@/lib/ai/rate-limit";
import { generateGameWords, wordsRequestSchema } from "@/lib/games/words";
import { pickBankWords } from "@/lib/games/word-bank";
import { ApiError, errorResponse } from "@/lib/supabase/auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";

/**
 * POST /api/games/words — генерация пачки слов.
 * Без авторизации или при недоступности AI — встроенный банк (HTTP 200).
 * Технические ошибки AI никогда не показываются пользователю.
 */
export async function POST(request: Request) {
  try {
    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      throw new ApiError("Сұрау JSON пішімінде болуы керек.", 400);
    }
    const parsed = wordsRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiError("Ойын сөздерінің параметрлерін тексеріңіз.", 400);
    }
    const input = parsed.data;

    const supabase = await getSupabaseServerClient();
    if (!supabase) {
      return Response.json({
        words: pickBankWords(input),
        source: "bank",
      });
    }

    // Определяем пользователя без броска: гость → банк.
    const { data: { user } } = await supabase.auth.getUser();
    const aiStatus = getAiRuntimeStatus();
    if (!user || !aiStatus.configured) {
      return Response.json({ words: pickBankWords(input), source: "bank" });
    }

    // Rate limit + журнал использования (существующая система, 10 запросов/мин на пользователя).
    const usage = await startAiUsage(supabase, user.id, aiStatus.model || "unknown", "games_words", {
      count: input.count,
      grade: input.grade,
      category: input.category,
    });

    const result = await generateGameWords(input);
    await getAiUsageClient()
      .from("ai_usage_logs")
      .update({
        status: result.source === "ai" ? "complete" : "failed",
        usage_metadata: { count: result.words.length, source: result.source },
      })
      .eq("id", usage.id)
      .eq("teacher_id", user.id);

    return Response.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
