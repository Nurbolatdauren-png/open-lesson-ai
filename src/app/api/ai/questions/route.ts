import { z } from "zod";
import { getAiSystemInstruction, getProfileLocale } from "@/lib/ai/prompts";
import {
  createLareperCompletion,
  getAiRuntimeStatus,
  lareperErrorMessage,
  LareperError,
  parseLareperJsonObject,
  type AiMessage,
} from "@/lib/ai/lareper";
import { startAiUsage } from "@/lib/ai/rate-limit";
import { quizQuestionSchema, quizSetupSchema } from "@/lib/education";
import { QuestionGenerationError, validateSourceQuestions } from "@/lib/question-generator";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import { logSafeError } from "@/lib/supabase/diagnostics";
import { createUserNotification } from "@/lib/supabase/notifications";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const requestSchema = z.object({ setup: z.unknown() });
const outputSchema = z.object({
  questions: z.array(quizQuestionSchema).min(1).max(40),
});

function buildPrompt(setup: z.infer<typeof quizSetupSchema>, locale: "kk" | "ru") {
  const language = locale === "ru" ? "русском" : "казахском";
  return [
    `Қазақстан мектебінің ${setup.grade}-сыныбына ${setup.subject} пәнінен ${setup.topic} тақырыбы бойынша дәл ${setup.questionCount} сұрақ жаса.`,
    `Весь текст вопросов, вариантов, объяснений и доказательств пиши на ${language} языке. Значения type и difficulty оставляй точно из переданных казахских перечислений.`,
    `Оқу мақсаты: ${setup.learningObjective}. Қиындық: ${setup.difficulty}. Ұпай: әр сұраққа ${setup.pointsPerQuestion}.`,
    `Сұрақ түрлері тек мына тізімнен: ${setup.questionTypes.join(", ")}.`,
    "Әр сұрақта тақырыпқа сай prompt, type, options, correctAnswers, explanation, difficulty, points, evidence және sourceName болсын.",
    setup.sourceText.trim()
      ? "Дұрыс жауаптардың барлығы мен дәлел мәтіні берілген sourceText-тен алынуы немесе сол дерекпен тікелей расталуы керек."
      : "Оқу материалы берілмеген. Сұрақтар тек пән, тақырып және оқу мақсатына сүйеніп жасалсын; тексерілмеген фактілер мен дерексіз дәлелдер қоспа.",
    "Бір сұрақты бірнеше рет қайталама. Әр сұрақтың prompt өрісінде тақырып атауы болсын.",
    setup.sourceText.trim()
      ? "Дәлелді материалдан алынған сөзбе-сөз қысқа үзіндімен келтір."
      : "Материал жоқ болса, evidence өрісіне тақырып бойынша тексеруге арналған қысқа түсіндірмені жаз.",
    "Шығысты тек JSON түрінде бер: {\"questions\":[{\"id\":\"q-1\",\"type\":\"...\",\"prompt\":\"...\",\"options\":[],\"correctAnswers\":[\"...\"],\"explanation\":\"...\",\"difficulty\":\"Орташа\",\"points\":1,\"evidence\":\"...\",\"sourceName\":\"...\"}]}. Markdown қоршауын қоспа.",
    setup.sourceText.trim() ? `Оқу материалы:\n${setup.sourceText.slice(0, 30000)}` : "",
  ].join("\n\n");
}

export async function POST(request: Request) {
  try {
    const user = await requireTeacher();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase сервер конфигурациясы бапталмаған.", 503);
    const aiStatus = getAiRuntimeStatus();
    if (!aiStatus.configured) {
      throw new ApiError("Сервердегі Lareper API кілті немесе моделі бапталмаған.", 503);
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
    const locale = await getProfileLocale(supabase, user.id);

    const usage = await startAiUsage(supabase, user.id, aiStatus.model || "unknown", "questions", {
      count: setup.questionCount,
    });

    try {
      const messages: AiMessage[] = [
        { role: "system", content: getAiSystemInstruction("tasks", locale) },
        { role: "user", content: buildPrompt(setup, locale) },
      ] satisfies Parameters<typeof createLareperCompletion>[0];
      let output: z.infer<typeof outputSchema> | undefined;
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        const text = await createLareperCompletion(messages, {
          json: true,
          maxTokens: 8192,
          temperature: attempt === 1 ? 0.2 : 0.1,
        });
        let candidate: z.infer<typeof outputSchema> | undefined;
        if (text.trim()) {
          try {
            candidate = outputSchema.parse(parseLareperJsonObject(text));
          } catch {
            candidate = undefined;
          }
        }
        if (
          candidate &&
          candidate.questions.length === setup.questionCount &&
          new Set(candidate.questions.map((question) => question.prompt.trim().toLocaleLowerCase("kk"))).size === candidate.questions.length
        ) {
          output = candidate;
          break;
        }
        if (attempt === 2) {
          throw candidate
            ? new QuestionGenerationError(candidate.questions.length !== setup.questionCount
              ? `Күтілгені ${setup.questionCount}, алынғаны ${candidate.questions.length} сұрақ.`
              : "Сұрақтар қайталанады. Қайта көріңіз.")
            : new Error("Lareper толық емес немесе жарамсыз JSON қайтарды.");
        }
        messages.push(
          { role: "assistant", content: text },
          {
            role: "user",
            content: `Алдыңғы жауапты түзет. Тек ${setup.questionCount} бірегей сұрақ бар {"questions":[...]} JSON объектісін қайтар. Markdown қоспа.`,
          },
        );
      }
      if (!output) throw new Error("Lareper талапқа сай сұрақ жасай алмады.");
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
      await createUserNotification(supabase, {
        userId: user.id,
        kind: "document_created",
        title: "Тест сұрақтары дайын",
        body: `${setup.topic} · ${questions.length} сұрақ`,
        href: "/workspace",
        metadata: { documentType: "Сұрақтар", count: questions.length },
      });
      return Response.json({ questions });
    } catch (error) {
      await supabase.from("ai_usage_logs").update({ status: "failed" }).eq("id", usage.id).eq("teacher_id", user.id);
      await createUserNotification(supabase, {
        userId: user.id,
        kind: "ai_error",
        title: "Сұрақтарды генерациялау сәтсіз аяқталды",
        body: "Тақырып пен оқу материалын тексеріп, қайта көріңіз.",
        href: "/questions",
        metadata: { operation: "questions" },
      });
      logSafeError("Lareper question generation failed", error);
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        error instanceof QuestionGenerationError
          ? error.message
          : error instanceof LareperError
            ? lareperErrorMessage(error, "text")
            : "Lareper дереккөзге сай сұрақ жасай алмады. Материал мен оқу мақсатын нақтылаңыз.",
        error instanceof LareperError && (error.status === 402 || error.status === 429) ? error.status : 502,
      );
    }
  } catch (error) {
    return errorResponse(error);
  }
}
