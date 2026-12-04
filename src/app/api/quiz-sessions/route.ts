import { randomBytes } from "node:crypto";
import { quizDocumentSchema } from "@/lib/education";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const teacher = await requireTeacher();
    const body: unknown = await request.json();
    const parsed = quizDocumentSchema.safeParse(body);
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Тест мәліметтері жарамсыз.", 400);

    const supabase = getSupabaseAdminClient();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const code = randomBytes(5).toString("hex").toUpperCase();
      const { data, error } = await supabase
        .from("quiz_sessions")
        .insert({
          teacher_id: teacher.id,
          code,
          title: parsed.data.title,
          quiz: JSON.parse(JSON.stringify(parsed.data)),
          status: "waiting",
          current_question_index: -1,
        })
        .select("id, code, title, status, current_question_index")
        .single();
      if (!error && data) return Response.json({ session: data });
      if (error?.code !== "23505") throw error;
    }
    throw new ApiError("Бірегей сессия кодын жасау мүмкін болмады. Қайталап көріңіз.", 503);
  } catch (error) {
    return errorResponse(error);
  }
}
