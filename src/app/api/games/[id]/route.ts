import { z } from "zod";
import type { Json } from "@/lib/supabase/database.types";
import { GameValidationError, rowToSavedGame, updateGameSchema, validateGameWords } from "@/lib/games/validation";
import { ApiError, errorResponse, requireUser } from "@/lib/supabase/auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const idSchema = z.uuid();

type GameRouteContext = { params: Promise<{ id: string }> };

/** PATCH /api/games/[id] — обновить свою игру. */
export async function PATCH(request: Request, context: GameRouteContext) {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) throw new ApiError("Ойын ID жарамсыз.", 400);

    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      throw new ApiError("Сұрау JSON пішімінде болуы керек.", 400);
    }
    const parsed = updateGameSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiError(parsed.error.issues[0]?.message || "Ойын деректері жарамсыз.", 400);
    }

    const updates: {
      title?: string;
      settings?: Json;
      words?: Json;
      is_public?: boolean;
    } = {};
    if (parsed.data.title !== undefined) updates.title = parsed.data.title.trim() || "Дауысты және дауыссыз дыбыстар";
    if (parsed.data.settings !== undefined) updates.settings = parsed.data.settings as unknown as Json;
    if (parsed.data.isPublic !== undefined) updates.is_public = parsed.data.isPublic;
    if (parsed.data.words !== undefined) {
      try {
        updates.words = validateGameWords(parsed.data.words) as unknown as Json;
      } catch (validationError) {
        if (validationError instanceof GameValidationError) {
          throw new ApiError(validationError.message, 400);
        }
        throw validationError;
      }
    }
    if (Object.keys(updates).length === 0) throw new ApiError("Жаңартатын деректер жоқ.", 400);

    const { data, error } = await supabase
      .from("games")
      .update(updates)
      .eq("id", id)
      .eq("owner_id", user.id)
      .select("id, owner_id, type, title, settings, words, is_public, created_at")
      .maybeSingle();
    if (error) throw new ApiError("Ойынды жаңарту мүмкін болмады.", 503);
    if (!data) throw new ApiError("Ойын табылмады немесе сізге тиесілі емес.", 404);
    return Response.json({ game: rowToSavedGame(data) });
  } catch (error) {
    return errorResponse(error);
  }
}

/** DELETE /api/games/[id] — удалить свою игру. */
export async function DELETE(_request: Request, context: GameRouteContext) {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) throw new ApiError("Ойын ID жарамсыз.", 400);

    const { data, error } = await supabase
      .from("games")
      .delete()
      .eq("id", id)
      .eq("owner_id", user.id)
      .select("id")
      .maybeSingle();
    if (error) throw new ApiError("Ойынды жою мүмкін болмады.", 503);
    if (!data) throw new ApiError("Ойын табылмады немесе сізге тиесілі емес.", 404);
    return Response.json({ deleted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
