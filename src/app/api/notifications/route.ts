import { z } from "zod";
import { ApiError, errorResponse, requireUser } from "@/lib/supabase/auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);

    const [notificationsResult, countResult] = await Promise.all([
      supabase
        .from("notifications")
        .select("id, kind, title, body, href, read_at, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .is("read_at", null),
    ]);
    if (notificationsResult.error || countResult.error) throw new ApiError("Хабарландыруларды жүктеу мүмкін болмады. Supabase migration/RLS баптауын тексеріңіз.", 503);

    return Response.json({
      notifications: notificationsResult.data,
      unreadCount: countResult.count || 0,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const parsed = z.object({ id: z.uuid().optional(), markAllRead: z.boolean().optional() })
      .refine((value) => Boolean(value.id) !== Boolean(value.markAllRead), {
        message: "Бір хабарландыруды немесе барлығын оқылды деп белгілеңіз.",
      })
      .safeParse(await request.json());
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Сұрау пішімі жарамсыз.", 400);

    let query = supabase.from("notifications").update({ read_at: new Date().toISOString() })
      .eq("user_id", user.id).is("read_at", null);
    if (parsed.data.id) query = query.eq("id", parsed.data.id);
    const { error } = await query;
    if (error) throw new ApiError("Хабарландыру күйін сақтау мүмкін болмады.", 503);
    return Response.json({ updated: true });
  } catch (error) {
    return errorResponse(error);
  }
}
