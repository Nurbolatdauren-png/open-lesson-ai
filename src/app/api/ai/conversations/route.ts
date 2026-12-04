import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const user = await requireTeacher();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const { data, error } = await supabase
      .from("ai_conversations")
      .select("id, title, mode, created_at, updated_at")
      .eq("teacher_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) throw new ApiError("Диалогтар тізімін жүктеу мүмкін болмады.", 503);
    return Response.json({ conversations: data });
  } catch (error) {
    return errorResponse(error);
  }
}
