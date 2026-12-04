import { z } from "zod";
import { quizDocumentSchema } from "@/lib/education";
import { gradeResponse } from "@/lib/realtime-quiz";
import { readQuizGuestParticipantId } from "@/lib/realtime-quiz-guest";
import { ApiError, errorResponse } from "@/lib/supabase/auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { enforceRequestLimit } from "@/lib/request-limit";

const answerSchema = z.object({
  questionId: z.string().min(1).max(80),
  response: z.array(z.string().max(500)).min(1).max(8),
});

export async function POST(request: Request, context: RouteContext<"/api/quiz-sessions/[code]/answer">) {
  try {
    const { code } = await context.params;
    if (!/^[A-F0-9]{10}$/i.test(code)) throw new ApiError("Сессия коды дұрыс емес.", 400);
    const body = answerSchema.safeParse(await request.json());
    if (!body.success) throw new ApiError("Жауап пішімі жарамсыз.", 400);
    const participantId = readQuizGuestParticipantId(request, code);
    if (!participantId) throw new ApiError("Қатысушы сеансы жарамсыз немесе аяқталған.", 401);
    await enforceRequestLimit("quiz_answer", participantId);

    const supabase = getSupabaseAdminClient();
    const { data: session, error: sessionError } = await supabase
      .from("quiz_sessions")
      .select("id, quiz, status, current_question_index")
      .eq("code", code.toUpperCase())
      .maybeSingle();
    if (sessionError) throw sessionError;
    if (!session || session.status !== "active") throw new ApiError("Тест қазір жауап қабылдамайды.", 409);

    const { data: participant, error: participantError } = await supabase
      .from("quiz_participants")
      .select("id")
      .eq("id", participantId)
      .eq("session_id", session.id)
      .maybeSingle();
    if (participantError) throw participantError;
    if (!participant) throw new ApiError("Қатысушы табылмады. Сессияға қайта қосылыңыз.", 404);

    const parsedQuiz = quizDocumentSchema.safeParse(session.quiz);
    if (!parsedQuiz.success) throw new ApiError("Сақталған тест құрылымы жарамсыз.", 500);
    const question = parsedQuiz.data.questions[session.current_question_index];
    if (!question || question.id !== body.data.questionId) throw new ApiError("Бұл сұрақ қазір жауап қабылдамайды.", 409);
    const result = gradeResponse(question, body.data.response);

    const { error: insertError } = await supabase.from("quiz_answers").insert({
      participant_id: participant.id,
      question_id: question.id,
      response: body.data.response,
      is_correct: result.correct,
      points_awarded: result.points,
    });
    if (insertError?.code === "23505") throw new ApiError("Бұл сұраққа жауабыңыз қабылданған.", 409);
    if (insertError?.code === "23514") throw new ApiError("Сұрақ аяқталды немесе жауап қабылданбады.", 409);
    if (insertError) throw insertError;

    return Response.json({ accepted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
