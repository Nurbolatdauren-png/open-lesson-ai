import { z } from "zod";
import { quizDocumentSchema } from "@/lib/education";
import { toPublicQuestion } from "@/lib/realtime-quiz";
import { broadcastSessionUpdate } from "@/lib/supabase/broadcast";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

const controlSchema = z.object({ action: z.enum(["start", "next", "close"]) });

export async function POST(request: Request, context: RouteContext<"/api/quiz-sessions/[code]/control">) {
  try {
    const teacher = await requireTeacher();
    const { code } = await context.params;
    const body = controlSchema.safeParse(await request.json());
    if (!body.success) throw new ApiError("Басқару әрекеті жарамсыз.", 400);

    const supabase = getSupabaseAdminClient();
    const { data: session, error: readError } = await supabase
      .from("quiz_sessions")
      .select("id, code, quiz, status, current_question_index")
      .eq("code", code.toUpperCase())
      .eq("teacher_id", teacher.id)
      .maybeSingle();
    if (readError) throw readError;
    if (!session) throw new ApiError("Сессия табылмады.", 404);
    const parsedQuiz = quizDocumentSchema.safeParse(session.quiz);
    if (!parsedQuiz.success) throw new ApiError("Сақталған тест құрылымы жарамсыз.", 500);

    let status: "waiting" | "active" | "closed";
    let index = session.current_question_index;
    if (body.data.action === "close") {
      status = "closed";
    } else if (body.data.action === "start") {
      if (session.status !== "waiting") throw new ApiError("Тек күту режиміндегі сессияны бастауға болады.", 409);
      status = "active";
      index = 0;
    } else {
      if (session.status !== "active") throw new ApiError("Келесі сұраққа өту үшін тест басталған болуы керек.", 409);
      index += 1;
      status = index >= parsedQuiz.data.questions.length ? "closed" : "active";
      if (status === "closed") index = parsedQuiz.data.questions.length;
    }

    const { error: updateError } = await supabase
      .from("quiz_sessions")
      .update({ status, current_question_index: index })
      .eq("id", session.id);
    if (updateError) throw updateError;

    const question = status === "active" ? toPublicQuestion(parsedQuiz.data.questions[index]) : null;
    try {
      await broadcastSessionUpdate(session.code, { status, question });
    } catch (error) {
      console.error("Quiz session realtime broadcast failed:", error);
      throw new ApiError("Сессия жаңартылды, бірақ Realtime хабарламасы жіберілмеді. Supabase Realtime баптауын тексеріңіз.", 503);
    }
    return Response.json({ status, currentQuestionIndex: index, question });
  } catch (error) {
    return errorResponse(error);
  }
}
