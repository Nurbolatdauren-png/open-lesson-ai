import { z } from "zod";
import { ApiError, errorResponse, requireRole } from "@/lib/supabase/auth";
import { getAiRuntimeStatus } from "@/lib/ai/lareper";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    await requireRole(["admin", "super_admin"]);
    const daysValue = new URL(request.url).searchParams.get("days") || "7";
    const parsedDays = z.enum(["7", "30"]).safeParse(daysValue);
    if (!parsedDays.success) throw new ApiError("Статистика кезеңі 7 немесе 30 күн болуы керек.", 400);
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const { data, error } = await supabase.rpc("get_platform_analytics", {
      p_days: Number(parsedDays.data),
    });
    if (error) throw new ApiError("Статистиканы жүктеу мүмкін болмады. Supabase platform migration/RLS баптауын тексеріңіз.", 503);

    return Response.json({
      analytics: data,
      supabaseStatus: "connected",
      ai: getAiRuntimeStatus(),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
