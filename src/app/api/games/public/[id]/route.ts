import { z } from "zod";
import { rowToPublicGame } from "@/lib/games/validation";
import { ApiError, errorResponse } from "@/lib/supabase/auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";

/**
 * GET /api/games/public/[id] — публичная игра без авторизации.
 * RLS разрешает чтение только is_public = true. Данные владельца не раскрываются.
 */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    if (!z.uuid().safeParse(id).success) throw new ApiError("Ойын ID жарамсыз.", 400);
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);

    const { data, error } = await supabase
      .from("games")
      .select("id, owner_id, type, title, settings, words, is_public, created_at")
      .eq("id", id)
      .eq("is_public", true)
      .maybeSingle();
    if (error) throw new ApiError("Ойынды жүктеу мүмкін болмады.", 503);
    if (!data) throw new ApiError("Ойын табылмады немесе жабық.", 404);
    return Response.json({ game: rowToPublicGame(data) });
  } catch (error) {
    return errorResponse(error);
  }
}
