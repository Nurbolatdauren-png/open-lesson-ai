import { z } from "zod";
import { quizDocumentSchema } from "@/lib/education";
import { toPublicQuestion } from "@/lib/realtime-quiz";
import { createQuizGuestCookie, readQuizGuestParticipantId } from "@/lib/realtime-quiz-guest";
import { broadcastSessionUpdate } from "@/lib/supabase/broadcast";
import { ApiError, errorResponse } from "@/lib/supabase/auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { enforceRequestLimit, publicRequestIdentity } from "@/lib/request-limit";

const joinSchema = z.object({ displayName: z.string().trim().min(1).max(80) });

export async function GET(request: Request, context: RouteContext<"/api/quiz-sessions/[code]/join">) {
  try {
    const { code } = await context.params;
    if (!/^[A-F0-9]{10}$/i.test(code)) throw new ApiError("Сессия коды дұрыс емес.", 400);
    const participantId = readQuizGuestParticipantId(request, code);
    if (!participantId) throw new ApiError("Қатысушы сеансы табылмады. Тестке қайта қосылыңыз.", 401);
    await enforceRequestLimit("quiz_poll", participantId);
    const supabase = getSupabaseAdminClient();
    const { data: session, error: sessionError } = await supabase
      .from("quiz_sessions")
      .select("id, code, title, quiz, status, current_question_index")
      .eq("code", code.toUpperCase())
      .maybeSingle();
    if (sessionError) throw sessionError;
    if (!session) throw new ApiError("Сессия табылмады.", 404);
    const { data: participant, error: participantError } = await supabase
      .from("quiz_participants")
      .select("id, display_name")
      .eq("id", participantId)
      .eq("session_id", session.id)
      .maybeSingle();
    if (participantError) throw participantError;
    if (!participant) throw new ApiError("Қатысушы табылмады.", 404);
    const quiz = quizDocumentSchema.safeParse(session.quiz);
    if (!quiz.success) throw new ApiError("Сақталған тест құрылымы жарамсыз.", 500);
    const question = session.status === "active" ? quiz.data.questions[session.current_question_index] : null;
    return Response.json({
      participant,
      session: { code: session.code, title: session.title, status: session.status },
      question: question ? toPublicQuestion(question) : null,
    }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: RouteContext<"/api/quiz-sessions/[code]/join">) {
  try {
    const { code } = await context.params;
    if (!/^[A-F0-9]{10}$/i.test(code)) throw new ApiError("Сессия коды дұрыс емес.", 400);
    const body = joinSchema.safeParse(await request.json());
    if (!body.success) throw new ApiError("Атыңызды 1–80 таңба аралығында енгізіңіз.", 400);
    await enforceRequestLimit("quiz_join", publicRequestIdentity(request));

    const supabase = getSupabaseAdminClient();
    const { data: session, error: sessionError } = await supabase
      .from("quiz_sessions")
      .select("id, code, title, quiz, status, current_question_index")
      .eq("code", code.toUpperCase())
      .maybeSingle();
    if (sessionError) throw sessionError;
    if (!session || session.status === "closed") throw new ApiError("Сессия табылмады немесе аяқталған.", 404);

    const existingId = readQuizGuestParticipantId(request, code);
    if (existingId) {
      const { data: existingParticipant, error: existingError } = await supabase
        .from("quiz_participants")
        .select("id, display_name")
        .eq("id", existingId)
        .eq("session_id", session.id)
        .maybeSingle();
      if (existingError) throw existingError;
      if (existingParticipant) {
        const quiz = quizDocumentSchema.safeParse(session.quiz);
        if (!quiz.success) throw new ApiError("Сақталған тест құрылымы жарамсыз.", 500);
        const currentQuestion = session.status === "active" && session.current_question_index >= 0
          ? quiz.data.questions[session.current_question_index]
          : null;
        if (currentQuestion === undefined) throw new ApiError("Сессия сұрағы табылмады.", 500);
        return Response.json({
          participant: existingParticipant,
          session: { code: session.code, title: session.title, status: session.status },
          question: currentQuestion ? toPublicQuestion(currentQuestion) : null,
          realtimeAvailable: true,
        }, {
          headers: { "Cache-Control": "private, no-store" },
        });
      }
    }

    const { count, error: countError } = await supabase
      .from("quiz_participants")
      .select("id", { count: "exact", head: true })
      .eq("session_id", session.id);
    if (countError) throw countError;
    if ((count || 0) >= 200) throw new ApiError("Бұл сессияда қатысушы санының шегі толды.", 409);

    const { data: newParticipant, error: participantError } = await supabase
      .from("quiz_participants")
      .insert({ session_id: session.id, display_name: body.data.displayName })
      .select("id, display_name")
      .single();
    if (participantError) throw participantError;

    const quiz = quizDocumentSchema.safeParse(session.quiz);
    if (!quiz.success) throw new ApiError("Сақталған тест құрылымы жарамсыз.", 500);
    const currentQuestion = session.status === "active" && session.current_question_index >= 0
      ? quiz.data.questions[session.current_question_index]
      : null;
    if (currentQuestion === undefined) throw new ApiError("Сессия сұрағы табылмады.", 500);

    let realtimeAvailable = true;
    try {
      await broadcastSessionUpdate(session.code, {
        status: session.status,
        question: currentQuestion ? toPublicQuestion(currentQuestion) : null,
        participantCount: (count || 0) + 1,
      });
    } catch (error) {
      console.error("Participant join broadcast failed:", error);
      realtimeAvailable = false;
    }

    return Response.json({
      participant: newParticipant,
      session: { code: session.code, title: session.title, status: session.status },
      question: currentQuestion ? toPublicQuestion(currentQuestion) : null,
      realtimeAvailable,
    }, {
      headers: {
        "Set-Cookie": createQuizGuestCookie(code, newParticipant.id),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
