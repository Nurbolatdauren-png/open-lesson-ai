import { quizDocumentSchema } from "@/lib/education";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(_request: Request, context: RouteContext<"/api/quiz-sessions/[code]">) {
  try {
    const teacher = await requireTeacher();
    const { code } = await context.params;
    const supabase = getSupabaseAdminClient();
    const { data: session, error: sessionError } = await supabase
      .from("quiz_sessions")
      .select("id, code, title, status, current_question_index, quiz")
      .eq("code", code.toUpperCase())
      .eq("teacher_id", teacher.id)
      .maybeSingle();
    if (sessionError) throw sessionError;
    if (!session) throw new ApiError("Сессия табылмады.", 404);
    const quiz = quizDocumentSchema.safeParse(session.quiz);
    if (!quiz.success) throw new ApiError("Сақталған тест құрылымы жарамсыз.", 500);

    const { data: participants, error: participantsError } = await supabase
      .from("quiz_participants")
      .select("id, display_name, joined_at")
      .eq("session_id", session.id)
      .order("joined_at");
    if (participantsError) throw participantsError;

    const participantIds = (participants || []).map((participant) => participant.id);
    const answerRows = participantIds.length
      ? await supabase.from("quiz_answers").select("participant_id, is_correct, points_awarded").in("participant_id", participantIds)
      : { data: [], error: null };
    if (answerRows.error) throw answerRows.error;

    const results = (participants || []).map((participant) => {
      const participantAnswers = (answerRows.data || []).filter((answer) => answer.participant_id === participant.id);
      return {
        id: participant.id,
        name: participant.display_name,
        joinedAt: participant.joined_at,
        points: participantAnswers.reduce((sum, answer) => sum + answer.points_awarded, 0),
        correctCount: participantAnswers.filter((answer) => answer.is_correct).length,
        answeredCount: participantAnswers.length,
      };
    });

    return Response.json({
      session: {
        id: session.id,
        code: session.code,
        title: session.title,
        status: session.status,
        currentQuestionIndex: session.current_question_index,
        questionCount: quiz.data.questions.length,
      },
      participants: results,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
