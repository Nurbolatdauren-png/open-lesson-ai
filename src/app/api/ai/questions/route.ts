import { z } from "zod";
import { getAiSystemInstruction } from "@/lib/ai/prompts";
import { getGeminiClient, GEMINI_TEXT_MODEL } from "@/lib/ai/gemini";
import { startAiUsage } from "@/lib/ai/rate-limit";
import { quizQuestionSchema, quizSetupSchema } from "@/lib/education";
import { QuestionGenerationError, validateSourceQuestions } from "@/lib/question-generator";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import { logSafeError } from "@/lib/supabase/diagnostics";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const requestSchema = z.object({ setup: z.unknown() });
const outputSchema = z.object({
  questions: z.array(quizQuestionSchema).min(1).max(40),
});

function buildPrompt(setup: z.infer<typeof quizSetupSchema>) {
  return [
    `Қазақстан мектебінің ${setup.grade}-сыныбына ${setup.subject} пәнінен ${setup.topic} тақырыбы бойынша дәл ${setup.questionCount} сұрақ жаса.`,
    `Оқу мақсаты: ${setup.learningObjective}. Қиындық: ${setup.difficulty}. Ұпай: әр сұраққа ${setup.pointsPerQuestion}.`,
    `Сұрақ түрлері тек мына тізімнен: ${setup.questionTypes.join(", ")}.`,
    "Әр сұрақта тақырыпқа сай prompt, type, options, correctAnswers, explanation, difficulty, points, evidence және sourceName болсын.",
    "Дұрыс жауаптардың барлығы мен дәлел мәтіні берілген sourceText-тен алынуы немесе сол дерекпен тікелей расталуы керек. Дереккөзге сәйкес келмейтін жауап, дата не факт қоспа.",
    "Бір сұрақты бірнеше рет қайталама. Әр сұрақтың prompt өрісінде тақырып атауы болсын. Дәлелді материалдан алынған сөзбе-сөз қысқа үзіндімен келтір.",
    "Шығысты тек JSON түрінде бер: {\"questions\":[{\"id\":\"q-1\",\"type\":\"...\",\"prompt\":\"...\",\"options\":[],\"correctAnswers\":[\"...\"],\"explanation\":\"...\",\"difficulty\":\"Орташа\",\"points\":1,\"evidence\":\"...\",\"sourceName\":\"...\"}]}. Markdown қоршауын қоспа.",
    `Оқу материалы:\n${setup.sourceText.slice(0, 30000)}`,
  ].join("\n\n");
}

export async function POST(request: Request) {
  try {
    const user = await requireTeacher();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase сервер конфигурациясы бапталмаған.", 503);
    if (!process.env.GEMINI_API_KEY?.trim()) {
      throw new ApiError("Gemini API кілті жоқ. GEMINI_API_KEY мәнін .env.local файлына қосыңыз.", 503);
    }

    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      throw new ApiError("Сұрау JSON пішімінде болуы керек.", 400);
    }
    const parsedRequest = requestSchema.safeParse(raw);
    if (!parsedRequest.success) throw new ApiError("Сұрақ құрастыру деректерін тексеріңіз.", 400);
    const parsedSetup = quizSetupSchema.safeParse(parsedRequest.data.setup);
    if (!parsedSetup.success) throw new ApiError(parsedSetup.error.issues[0]?.message || "Тест деректерін тексеріңіз.", 400);
    const setup = parsedSetup.data;
    if (setup.sourceText.trim().length < 160) {
      throw new ApiError("Нақты сұрақ құрастыру үшін кемінде 160 таңбалық оқу материалын енгізіңіз.", 400);
    }
    const sourceWords = setup.topic.toLocaleLowerCase("kk").split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 5);
    const sourceText = setup.sourceText.toLocaleLowerCase("kk");
    if (sourceWords.length && !sourceWords.some((word) => sourceText.includes(word))) {
      throw new ApiError("Оқу материалынан тақырыпқа қатысты сөз табылмады. Тақырыпты не дереккөзді тексеріңіз.", 400);
    }

    const usage = await startAiUsage(supabase, user.id, GEMINI_TEXT_MODEL, "questions", {
      count: setup.questionCount,
    });

    try {
      const response = await getGeminiClient().models.generateContent({
        model: GEMINI_TEXT_MODEL,
        contents: buildPrompt(setup),
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(outputSchema),
          maxOutputTokens: 8192,
          abortSignal: AbortSignal.timeout(90_000),
          systemInstruction: getAiSystemInstruction("tasks"),
        },
      });
      if (!response.text) throw new Error("Gemini бос жауап қайтарды.");
      const output = outputSchema.parse(JSON.parse(response.text));
      if (output.questions.length !== setup.questionCount) {
        throw new QuestionGenerationError(`Күтілгені ${setup.questionCount}, алынғаны ${output.questions.length} сұрақ.`);
      }
      if (new Set(output.questions.map((question) => question.prompt.trim().toLocaleLowerCase("kk"))).size !== output.questions.length) {
        throw new QuestionGenerationError("Сұрақтар қайталанады. Қайта көріңіз.");
      }
      const questions = validateSourceQuestions(output.questions, setup);
      const { error: logError } = await supabase
        .from("ai_usage_logs")
        .update({
          status: "complete",
          usage_metadata: { count: questions.length },
        })
        .eq("id", usage.id)
        .eq("teacher_id", user.id);
      if (logError) throw new ApiError("Сұрақтар жасалды, бірақ AI журналына жазылмады.", 503);
      return Response.json({ questions });
    } catch (error) {
      await supabase.from("ai_usage_logs").update({ status: "failed" }).eq("id", usage.id).eq("teacher_id", user.id);
      logSafeError("Gemini question generation failed", error);
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        error instanceof QuestionGenerationError ? error.message : "Gemini дереккөзге сай сұрақ жасай алмады. Материал мен оқу мақсатын нақтылаңыз.",
        502,
      );
    }
  } catch (error) {
    return errorResponse(error);
  }
}
