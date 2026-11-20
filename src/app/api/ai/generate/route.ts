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
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import { logSafeError } from "@/lib/supabase/diagnostics";
import { createUserNotification } from "@/lib/supabase/notifications";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  type: z.enum(["presentation", "tasks", "quiz"]),
  form: z.record(z.string(), z.string().max(8000)).refine(
    (form) => Object.keys(form).length <= 24,
    "Өрістер саны шектен асты.",
  ),
});

const outputSchema = z.object({
  sections: z.array(z.object({
    title: z.string().trim().min(1).max(160),
    content: z.string().trim().min(20).max(10000),
  })).min(1).max(20),
});

function validateRequiredFields(type: "presentation" | "tasks" | "quiz", form: Record<string, string>) {
  const required = type === "presentation"
    ? ["topic", "subject", "grade"]
    : ["subject", "grade", "topic"];
  for (const field of required) {
    if (!form[field]?.trim()) throw new ApiError(`«${field}» өрісін толтырыңыз.`, 400);
  }
}

function expectedCount(type: "presentation" | "tasks" | "quiz", form: Record<string, string>) {
  const rawCount = type === "presentation" ? form.slideCount : form.count;
  const count = Number(rawCount);
  const minimum = type === "presentation" || type === "quiz" ? 3 : 1;
  const maximum = type === "presentation" ? 20 : type === "quiz" ? 20 : 12;
  if (!Number.isInteger(count) || count < minimum || count > maximum) {
    throw new ApiError(`Материал саны ${minimum}–${maximum} аралығында болуы керек.`, 400);
  }
  return count;
}

function promptFor(type: "presentation" | "tasks" | "quiz", form: Record<string, string>, count: number, locale: "kk" | "ru") {
  const language = locale === "ru" ? "Орыс" : "Қазақ";
  const typeInstruction = type === "presentation"
    ? `${language} тілінде дәл ${count} слайдтан тұратын мазмұн жаса. Әр слайдтың қысқа атауы, негізгі мәтіні, тақырыпқа нақты сай визуал идеясы және қорытындысы болсын. Слайдты ұзақ абзацпен толтырма; кіріспе, оқу мақсаты, мазмұнды зерттеу, қолдану және қорытынды логикасын сақта.`
    : `${language} тілінде дәл ${count} ${type === "quiz" ? "тест сұрағын" : "оқу тапсырмасын"} жаса. Әр бөлімде нақты тапсырма, орындау нұсқауы, күтілетін жауап, түсіндірме, бағалау критерийі, дескриптор және ұпай болсын. Тестте нұсқалар мен дұрыс жауапты көрсет. Тапсырмалар формат пен ойлау дағдысы жағынан қайталанбасын.`;
  const source = form.sourceText?.trim();
  const sourceInstruction = source
    ? `Келесі берілген оқу материалын негізгі дереккөз ретінде пайдаланып, оның мазмұнына сәйкес тапсырмалар жаса:\n${source.slice(0, 30000)}`
    : "Қосымша оқу материалы берілмеген. Пән мен тақырып бойынша өзіңнің тексерілген біліміңе сүйеніп, жасай аласың; оқулықта жоқ фактілерді ойдан шығарма.";
  const taskType = form.taskType?.trim();
  return [
    "Қазақстан мектебінің мұғаліміне арнап тек сұралған мазмұнды JSON пішімінде жаса.",
    `Мәтін мазмұнын ${language} тілінде жаз.`,
    typeInstruction,
    "Барлық ұсыныс пәнге, сыныпқа, тақырыпқа және оқу мақсатына сай болсын. Тарихи не ғылыми деректі ойдан шығарма; дерек берілмесе, тексеруді мұғалімге ескерт.",
    taskType ? `Тапсырма форматы: ${taskType}.` : "",
    sourceInstruction,
    "Шығыстың пішімі: {\"sections\":[{\"title\":\"...\",\"content\":\"...\"}]}. Markdown қоршауын қоспа.",
    `Материал түрі: ${type}. Берілген мәліметтер: ${JSON.stringify(form)}`,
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
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Форма деректерін тексеріңіз.", 400);
    const { type, form } = parsed.data;
    const locale = await getProfileLocale(supabase, user.id);
    validateRequiredFields(type, form);
    const count = expectedCount(type, form);

    const usage = await startAiUsage(supabase, user.id, aiStatus.model || "unknown", type, { count });

    try {
      const messages: AiMessage[] = [
        { role: "system", content: getAiSystemInstruction(type === "presentation" ? "presentation" : "tasks", locale) },
        { role: "user", content: promptFor(type, form, count, locale) },
      ] satisfies Parameters<typeof createLareperCompletion>[0];
      let output: z.infer<typeof outputSchema> | undefined;
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        const text = await createLareperCompletion(messages, {
          json: true,
          maxTokens: 8192,
          temperature: attempt === 1 ? 0.3 : 0.1,
        });
        if (text.trim()) {
          try {
            const parsedOutput = parseLareperJsonObject(text);
            const candidate = outputSchema.parse(parsedOutput);
            if (candidate.sections.length === count) {
              output = candidate;
              break;
            }
          } catch {
            if (attempt === 2) throw new Error("Lareper толық емес немесе жарамсыз JSON қайтарды.");
          }
        } else if (attempt === 2) {
          throw new Error("Lareper бос жауап қайтарды.");
        }
        messages.push(
          { role: "assistant", content: text },
          {
            role: "user",
            content: `Алдыңғы жауапты түзет. Тек ${count} элементі бар {"sections":[{"title":"...","content":"..."}]} JSON объектісін қайтар. Markdown қоспа.`,
          },
        );
      }
      if (!output) throw new Error("Lareper талапқа сай материал жасай алмады.");
      const { error: logError } = await supabase
        .from("ai_usage_logs")
        .update({
          status: "complete",
          usage_metadata: { count, sections: output.sections.length },
        })
        .eq("id", usage.id)
        .eq("teacher_id", user.id);
      if (logError) throw new ApiError("Нәтиже жасалды, бірақ AI журналына жазылмады.", 503);
      const documentName = type === "presentation" ? "Презентация" : type === "tasks" ? "Тапсырма" : "Тест";
      await createUserNotification(supabase, {
        userId: user.id,
        kind: "document_created",
        title: `${documentName} дайын`,
        body: form.topic,
        href: "/workspace",
        metadata: { documentType: type },
      });
      return Response.json(output);
    } catch (error) {
      await supabase
        .from("ai_usage_logs")
        .update({ status: "failed" })
        .eq("id", usage.id)
        .eq("teacher_id", user.id);
      await createUserNotification(supabase, {
        userId: user.id,
        kind: "ai_error",
        title: "AI генерациясы аяқталмады",
        body: "Тапсырманы немесе модель баптауын тексеріп, қайта көріңіз.",
        href: "/settings",
        metadata: { operation: type },
      });
      logSafeError("Lareper structured generation failed", error);
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        error instanceof LareperError
          ? lareperErrorMessage(error, "text")
          : "Lareper талапқа сай материал жасай алмады. Форманы нақтылап, қайта көріңіз.",
        error instanceof LareperError && (error.status === 402 || error.status === 429) ? error.status : 502,
      );
    }
  } catch (error) {
    return errorResponse(error);
  }
}
