import type { Json } from "@/lib/supabase/database.types";
import { createGameSchema, rowToSavedGame, validateGameWords, GameValidationError } from "@/lib/games/validation";
import { ApiError, errorResponse, requireUser } from "@/lib/supabase/auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const DEFAULT_TITLE = "Дауысты және дауыссыз дыбыстар";

/** GET /api/games — мои игры (только владелец). */
export async function GET() {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);

    const { data, error } = await supabase
      .from("games")
      .select("id, owner_id, type, title, settings, words, is_public, created_at")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) {
      throw new ApiError("Ойындарды жүктеу мүмкін болмады. Supabase миграциясын тексеріңіз.", 503);
    }
    return Response.json({ games: (data || []).map(rowToSavedGame) });
  } catch (error) {
    return errorResponse(error);
  }
}

/** POST /api/games — сохранить игру. owner_id берётся с сервера. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);

    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      throw new ApiError("Сұрау JSON пішімінде болуы керек.", 400);
    }
    const parsed = createGameSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiError(parsed.error.issues[0]?.message || "Ойын деректері жарамсыз.", 400);
    }
    let words;
    try {
      words = validateGameWords(parsed.data.words);
    } catch (validationError) {
      if (validationError instanceof GameValidationError) {
        throw new ApiError(validationError.message, 400);
      }
      throw validationError;
    }

    const title = parsed.data.title?.trim() || DEFAULT_TITLE;
    const { data, error } = await supabase
      .from("games")
      .insert({
        owner_id: user.id,
        type: parsed.data.type,
        title,
        settings: parsed.data.settings as unknown as Json,
        words: words as unknown as Json,
        is_public: parsed.data.isPublic,
      })
      .select("id, owner_id, type, title, settings, words, is_public, created_at")
      .single();
    if (error) {
      throw new ApiError("Ойын Supabase-та сақталмады. Миграция мен RLS баптауын тексеріңіз.", 503);
    }
    return Response.json({ game: rowToSavedGame(data) });
  } catch (error) {
    return errorResponse(error);
  }
}
