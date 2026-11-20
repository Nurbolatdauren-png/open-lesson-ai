import { z } from "zod";
import { getAiSystemInstruction } from "@/lib/ai/prompts";
import {
  LessonOutputProblem,
  lessonPlanOutputSchema,
  validateLessonPlanOutput,
} from "@/lib/ai/lesson-plan-output";
import {
  createLareperCompletionWithMetadata,
  getAiRuntimeStatus,
  lareperErrorMessage,
  LareperCompletionError,
  LareperError,
  type AiMessage,
} from "@/lib/ai/lareper";
import { startAiUsage } from "@/lib/ai/rate-limit";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import { logSafeError } from "@/lib/supabase/diagnostics";
import { createUserNotification } from "@/lib/supabase/notifications";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  lessonFormSchema,
  lessonPlanDocumentSchema,
  openLessonFormSchema,
  openLessonDocumentSchema,
} from "@/lib/education";

const requestSchema = z.object({
  type: z.enum(["ҚМЖ", "Ашық сабақ"]),
  form: z.record(z.string(), z.string().max(50000)),
});

function repairPrompt(problem: LessonOutputProblem, finishReason: string | null, locale: "kk" | "ru") {
  const isRussian = locale === "ru";
  const instructions = isRussian
    ? "Исправь предыдущий ответ. Верни только полный JSON-объект со свойством stages и соблюдай исходные требования. Не добавляй Markdown. Ошибки проверки:"
    : "Алдыңғы жауапты түзет. Бастапқы талаптарды сақтап, stages қасиеті бар толық JSON объектісін ғана қайтар. Markdown қоспа. Тексеру қателері:";
  const truncated = finishReason === "length"
    ? isRussian
      ? "Предыдущий ответ был обрезан; сделай его короче и полностью заверши JSON."
      : "Алдыңғы жауап токен шегіне жетіп үзілуі мүмкін; жоспарды ықшамдап, JSON-ды толық аяқта."
    : "";
  return [instructions, ...problem.validationErrors, truncated].filter(Boolean).join("\n");
}

function outputFailureMessage(problem: LessonOutputProblem, locale: "kk" | "ru") {
  if (locale === "ru") {
    if (problem.kind === "json") return "AI не вернул полный JSON-план после повторной попытки. Сократите исходный материал и попробуйте снова.";
    if (problem.kind === "quality") return "AI-план не прошёл проверку длительности или этапов. Проверьте форму и повторите генерацию.";
    return "Структура плана AI не соответствует обязательным полям. Проверьте форму и попробуйте снова.";
  }
  if (problem.kind === "json") return "AI екі талпыныстан кейін де толық JSON жоспар қайтармады. Оқу материалын ықшамдап, қайта көріңіз.";
  if (problem.kind === "quality") return "AI жоспарының ұзақтығы немесе кезеңдері тексеруден өтпеді. Форманы тексеріп, қайта жасаңыз.";
  return "AI жоспары міндетті өрістерге сай келмеді. Форманы тексеріп, қайта жасап көріңіз.";
}

function logRejectedOutput(
  completion: Awaited<ReturnType<typeof createLareperCompletionWithMetadata>>,
  attempt: number,
  problem: LessonOutputProblem,
) {
  console.warn("[lesson-plan] Lareper output rejected", {
    attempt,
    http_status: completion.httpStatus,
    model: completion.model,
    finish_reason: completion.finishReason,
    content_length: completion.contentLength,
    validation_errors: problem.validationErrors.slice(0, 12),
  });
}

function logLareperFailure(error: LareperError | LareperCompletionError, model: string | null) {
  const isResponseError = error instanceof LareperCompletionError;
  console.warn("[lesson-plan] Lareper request failed", {
    http_status: isResponseError ? error.httpStatus : error.status,
    model: isResponseError ? error.model : model,
    finish_reason: null,
    content_length: 0,
    validation_errors: isResponseError ? error.validationErrors.slice(0, 12) : [],
  });
}

function buildPrompt(type: "ҚМЖ" | "Ашық сабақ", form: Record<string, string>, duration: number, locale: "kk" | "ru") {
  const source = form.sourceText?.slice(0, 18000) || "";
  const cleanForm = { ...form, sourceText: undefined };
  const outputLanguage = locale === "ru" ? "орыс тілінде" : "қазақ тілінде";
  const audience = form.educationType === "school"
    ? "мектебіне"
    : form.educationType === "college" ? "колледжіне" : "университетіне";
  return [
    `Қазақстанның оқу ${audience} арналған ${type} кезеңдерін жаса.`,
    `Сабақ мазмұнын ${outputLanguage} жаз. phase өрісінің үш мәнін дәл осы қазақша нұсқаларда қалдыр: Сабақтың басы, Сабақтың ортасы, Сабақтың соңы.`,
    "Әр кезеңді берілген пәнге, сынып/курсқа, тақырыпқа, оқу мақсатына және сабақ мақсатына нақты сәйкестендір. Басқа пәннің не сыныптың мазмұнын қоспа; бос optional өрістерге дерек ойдан қоспа.",
    `Жалпы ұзақтығы дәл ${duration} минут болуы керек. Кезең минуттарының қосындысын өзің тексер.`,
    "Кемінде 5, ең көбі 16 нақты кезең жаса. Әр кезеңге phase, title, minutes, teacherAction, studentAction, assessment, descriptors, differentiation, reflection, resources міндетті.",
    "descriptors өрісінде оқушының жетістігін тексеретін кемінде екі өлшемді дескриптор жаз. differentiation өрісінде қолдау деңгейі мен сараланған кеңейту міндетін нақты көрсет. reflection өрісінде осы кезеңге сай нақты өзін-өзі немесе сыныптық рефлексия сұрағын/тәсілін жаз.",
    "Критерийлер мен дескрипторлар нақты әрі өлшенетін болсын; бос шаблон, жалпы «жақсы/жаман» баға немесе көркем емес.",
    "Үш phase те болуы керек: Сабақтың басы, Сабақтың ортасы, Сабақтың соңы. Педагог әрекеті мен оқушы әрекеті бір тапсырманы сипаттасын; бағалау өлшемі әрекетке сай болсын.",
    "Тақырыптан бөлек факт қоспа. Тарихи/ғылыми мәліметті тексерілген деп жариялама. Берілген дереккөзде ақпарат жеткіліксіз болса, тексеруді мұғалімге ұсын.",
    `Сабақ түрі: ${type}. Мәліметтер: ${JSON.stringify(cleanForm)}`,
    source ? `Мұғалім берген оқу материалы (тек осы мазмұнға сүйен):\n${source}` : "",
    "Тек JSON қайтар: {\"stages\":[{\"phase\":\"...\",\"title\":\"...\",\"minutes\":5,\"teacherAction\":\"...\",\"studentAction\":\"...\",\"assessment\":\"...\",\"descriptors\":\"...\",\"differentiation\":\"...\",\"reflection\":\"...\",\"resources\":\"...\"}]}. Markdown қоспа.",
  ].filter(Boolean).join("\n\n");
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
    if (!parsedRequest.success) throw new ApiError(parsedRequest.error.issues[0]?.message || "Форма деректерін тексеріңіз.", 400);
    const { type, form } = parsedRequest.data;
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("locale")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) throw new ApiError("Профиль тілін оқу мүмкін болмады.", 503);
    const validatedFormResult = type === "Ашық сабақ"
      ? openLessonFormSchema.safeParse(form)
      : lessonFormSchema.safeParse(form);
    if (!validatedFormResult.success) {
      throw new ApiError(validatedFormResult.error.issues[0]?.message || "Форма деректерін тексеріңіз.", 400);
    }
    const validatedForm = validatedFormResult.data;
    const locale = form.language === "ru" || (form.language !== "kk" && profile?.locale === "ru")
      ? "ru"
      : "kk";
    const duration = validatedForm.duration;
    const normalizedForm = { ...form, educationType: validatedForm.educationType };

    const operation = type === "ҚМЖ" ? "lesson_plan" : "open_lesson";
    const usage = await startAiUsage(supabase, user.id, aiStatus.model || "unknown", operation, { type });

    try {
      const messages: AiMessage[] = [
        { role: "system", content: getAiSystemInstruction(type === "ҚМЖ" ? "lesson_plan" : "open_lesson", locale) },
        { role: "user", content: buildPrompt(type, normalizedForm, duration, locale) },
      ];
      let completion = await createLareperCompletionWithMetadata(messages, {
        json: true,
        maxTokens: 8192,
        temperature: 0.3,
      });
      let generated: z.infer<typeof lessonPlanOutputSchema> | undefined;
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        try {
          generated = validateLessonPlanOutput(completion.content, completion.finishReason, duration);
          break;
        } catch (error) {
          if (!(error instanceof LessonOutputProblem)) throw error;
          logRejectedOutput(completion, attempt, error);
          if (attempt === 2) throw new ApiError(outputFailureMessage(error, locale), 502);
          messages.push(
            { role: "assistant", content: completion.content },
            { role: "user", content: repairPrompt(error, completion.finishReason, locale) },
          );
          completion = await createLareperCompletionWithMetadata(messages, {
            json: true,
            maxTokens: 8192,
            temperature: 0.2,
          });
        }
      }
      if (!generated) throw new ApiError("AI жоспарын тексеру мүмкін болмады. Қайта көріңіз.", 502);

      const sourceNotice = form.sourceName
        ? `Жоспар мұғалім берген «${form.sourceName}» материалы мен AI көмегімен әзірленді. Нақты деректерді сабақ алдында тексеріңіз.`
        : "Жоспар AI көмегімен әзірленді. Нақты деректерді сенімді дереккөзбен тексеріңіз.";
      let document:
        | z.infer<typeof lessonPlanDocumentSchema>
        | z.infer<typeof openLessonDocumentSchema>;
      if (type === "ҚМЖ") {
        const validated = lessonFormSchema.parse(form);
        document = lessonPlanDocumentSchema.parse({
          documentType: "ҚМЖ",
            title: `Қысқа мерзімді жоспар: ${validated.topic}`,
            subject: validated.subject,
            section: validated.section,
            date: validated.date,
            teacher: validated.teacher,
            grade: validated.grade,
            educationType: validated.educationType,
            studentCount: validated.studentCount,
            learningObjective: validated.learningObjective,
            lessonObjective: validated.lessonObjective,
            duration,
            stages: generated.stages,
            sourceNotice,
        });
      } else {
        const validated = openLessonFormSchema.parse(form);
        document = openLessonDocumentSchema.parse({
          documentType: "Ашық сабақ",
          title: `Ашық сабақ: ${validated.topic}`,
          subject: validated.subject,
          grade: validated.grade,
          educationType: validated.educationType,
          teacher: validated.teacher,
          date: validated.date,
          studentCount: validated.studentCount,
          topic: validated.topic,
          learningObjective: validated.learningObjective,
          lessonObjective: validated.lessonObjective,
          duration,
          format: validated.format,
          stages: generated.stages,
          sourceNotice,
        });
      }

      const { error: logError } = await supabase
        .from("ai_usage_logs")
        .update({
          status: "complete",
          usage_metadata: { type, stages: document.stages.length },
        })
        .eq("id", usage.id)
        .eq("teacher_id", user.id);
      if (logError) throw new ApiError("Жоспар жасалды, бірақ AI журналына жазылмады.", 503);
      await createUserNotification(supabase, {
        userId: user.id,
        kind: "document_created",
        title: `${type} жоспары дайын`,
        body: form.topic || "",
        href: "/workspace",
        metadata: { documentType: type },
      });
      return Response.json({ document });
    } catch (error) {
      await supabase.from("ai_usage_logs").update({ status: "failed" }).eq("id", usage.id).eq("teacher_id", user.id);
      await createUserNotification(supabase, {
        userId: user.id,
        kind: "ai_error",
        title: "Сабақ жоспары жасалмады",
        body: "Форма мәліметтерін тексеріп, қайта генерациялаңыз.",
        href: "/settings",
        metadata: { operation: type === "ҚМЖ" ? "lesson_plan" : "open_lesson" },
      });
      logSafeError("Lareper lesson generation failed", error);
      if (error instanceof ApiError) throw error;
      if (error instanceof LareperError || error instanceof LareperCompletionError) {
        logLareperFailure(error, aiStatus.model);
      }
      if (error instanceof LareperCompletionError) {
        throw new ApiError("AI жауабы дұрыс JSON форматында келмеді. Форманы нақтылап, қайта көріңіз.", 502);
      }
      if (error instanceof LareperError) {
        throw new ApiError(
          lareperErrorMessage(error, "text"),
          error.status === 402 || error.status === 429 ? error.status : 502,
        );
      }
      if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
        throw new ApiError("AI қызметі уақытша қолжетімсіз. Біршама уақыттан кейін қайталап көріңіз.", 504);
      }
      throw new ApiError(
        "Жоспарды құрастыру кезінде қате пайда болды. Сабақ тақырыбын және міндетті өрістерді тексеріп, қайталаңыз.",
        502,
      );
    }
  } catch (error) {
    return errorResponse(error);
  }
}
