import { z } from "zod";
import { getAiSystemInstruction } from "@/lib/ai/prompts";
import {
  createLareperCompletion,
  getAiRuntimeStatus,
  lareperErrorMessage,
  LareperError,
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

const stageSchema = z.object({
  phase: z.enum(["Сабақтың басы", "Сабақтың ортасы", "Сабақтың соңы"]),
  title: z.string().trim().min(1).max(180),
  minutes: z.number().int().min(1).max(120),
  teacherAction: z.string().trim().min(1).max(2000),
  studentAction: z.string().trim().min(1).max(2000),
  assessment: z.string().trim().min(1).max(1200),
  resources: z.string().max(500),
});

const outputSchema = z.object({
  stages: z.array(stageSchema).min(5).max(16),
});

function assertQuality(stages: z.infer<typeof stageSchema>[], duration: number) {
  if (stages.reduce((sum, stage) => sum + stage.minutes, 0) !== duration) {
    throw new ApiError("AI кезеңдерінің минуттары жалпы сабақ ұзақтығына тең емес. Қайта генерациялаңыз.", 502);
  }
  const phases = new Set(stages.map((stage) => stage.phase));
  if (phases.size !== 3) {
    throw new ApiError("Жоспарда сабақтың басы, ортасы және соңы толық қамтылмады.", 502);
  }
  const titles = stages.map((stage) => stage.title.trim().toLocaleLowerCase());
  if (new Set(titles).size !== titles.length) {
    throw new ApiError("Жоспарда атауы қайталанған кезең бар. Қайта генерациялаңыз.", 502);
  }
}

function buildPrompt(type: "ҚМЖ" | "Ашық сабақ", form: Record<string, string>, duration: number) {
  const source = form.sourceText?.slice(0, 18000) || "";
  const cleanForm = { ...form, sourceText: undefined };
  return [
    `Қазақстан мектебіне арналған ${type} кезеңдерін жаса.`,
    `Жалпы ұзақтығы дәл ${duration} минут болуы керек. Кезең минуттарының қосындысын өзің тексер.`,
    "Кемінде 5, ең көбі 16 нақты кезең жаса. Әр кезеңге phase, title, minutes, teacherAction, studentAction, assessment, resources міндетті.",
    "Үш phase те болуы керек: Сабақтың басы, Сабақтың ортасы, Сабақтың соңы. Педагог әрекеті мен оқушы әрекеті бір тапсырманы сипаттасын; бағалау өлшемі әрекетке сай болсын.",
    "Тақырыптан бөлек факт қоспа. Тарихи/ғылыми мәліметті тексерілген деп жариялама. Берілген дереккөзде ақпарат жеткіліксіз болса, тексеруді мұғалімге ұсын.",
    `Сабақ түрі: ${type}. Мәліметтер: ${JSON.stringify(cleanForm)}`,
    source ? `Мұғалім берген оқу материалы (тек осы мазмұнға сүйен):\n${source}` : "",
    "Тек JSON қайтар: {\"stages\":[{\"phase\":\"...\",\"title\":\"...\",\"minutes\":5,\"teacherAction\":\"...\",\"studentAction\":\"...\",\"assessment\":\"...\",\"resources\":\"...\"}]}. Markdown қоспа.",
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
    const duration = type === "Ашық сабақ"
      ? openLessonFormSchema.parse(form).duration
      : lessonFormSchema.parse(form).duration;

    const operation = type === "ҚМЖ" ? "lesson_plan" : "open_lesson";
    const usage = await startAiUsage(supabase, user.id, aiStatus.model || "unknown", operation, { type });

    try {
      const text = await createLareperCompletion([
        { role: "system", content: getAiSystemInstruction(type === "ҚМЖ" ? "lesson_plan" : "open_lesson") },
        { role: "user", content: buildPrompt(type, form, duration) },
      ], { json: true, maxTokens: 8192, temperature: 0.3 });
      if (!text) throw new Error("Lareper бос жауап қайтарды.");
      const generated = outputSchema.parse(JSON.parse(text));
      assertQuality(generated.stages, duration);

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
      throw new ApiError(
        error instanceof LareperError
          ? lareperErrorMessage(error, "text")
          : "Lareper жарамды сабақ жоспарын жасай алмады. Форманы нақтылап, қайта көріңіз.",
        error instanceof LareperError && (error.status === 402 || error.status === 429) ? error.status : 502,
      );
    }
  } catch (error) {
    return errorResponse(error);
  }
}
