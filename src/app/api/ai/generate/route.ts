import { z } from "zod";
import { getAiSystemInstruction } from "@/lib/ai/prompts";
import { getGeminiClient, GEMINI_TEXT_MODEL } from "@/lib/ai/gemini";
import { startAiUsage } from "@/lib/ai/rate-limit";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import { logSafeError } from "@/lib/supabase/diagnostics";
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

const responseJsonSchema = {
  type: "OBJECT",
  properties: {
    sections: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          content: { type: "STRING" },
        },
        required: ["title", "content"],
        propertyOrdering: ["title", "content"],
      },
    },
  },
  required: ["sections"],
  propertyOrdering: ["sections"],
};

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

function promptFor(type: "presentation" | "tasks" | "quiz", form: Record<string, string>, count: number) {
  const typeInstruction = type === "presentation"
    ? `Қазақ тілінде дәл ${count} слайдтан тұратын мазмұн жаса. Әр слайдтың қысқа атауы, негізгі мәтіні, тақырыпқа нақты сай визуал идеясы және қорытындысы болсын. Слайдты ұзақ абзацпен толтырма; кіріспе, оқу мақсаты, мазмұнды зерттеу, қолдану және қорытынды логикасын сақта.`
    : `Қазақ тілінде дәл ${count} ${type === "quiz" ? "тест сұрағын" : "оқу тапсырмасын"} жаса. Әр бөлімде нақты тапсырма, орындау нұсқауы, күтілетін жауап, түсіндірме, бағалау критерийі, дескриптор және ұпай болсын. Тестте нұсқалар мен дұрыс жауапты көрсет. Тапсырмалар формат пен ойлау дағдысы жағынан қайталанбасын.`;
  return [
    "Қазақстан мектебінің мұғаліміне арнап тек сұралған мазмұнды JSON пішімінде жаса.",
    typeInstruction,
    "Барлық ұсыныс пәнге, сыныпқа, тақырыпқа және оқу мақсатына сай болсын. Тарихи не ғылыми деректі ойдан шығарма; дерек берілмесе, тексеруді мұғалімге ескерт.",
    "Шығыстың пішімі: {\"sections\":[{\"title\":\"...\",\"content\":\"...\"}]}. Markdown қоршауын қоспа.",
    `Материал түрі: ${type}. Берілген мәліметтер: ${JSON.stringify(form)}`,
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
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Форма деректерін тексеріңіз.", 400);
    const { type, form } = parsed.data;
    validateRequiredFields(type, form);
    const count = expectedCount(type, form);

    const usage = await startAiUsage(supabase, user.id, GEMINI_TEXT_MODEL, type, { count });

    try {
      const response = await getGeminiClient().models.generateContent({
        model: GEMINI_TEXT_MODEL,
        contents: promptFor(type, form, count),
        config: {
          responseMimeType: "application/json",
          responseJsonSchema,
          maxOutputTokens: 8192,
          abortSignal: AbortSignal.timeout(90_000),
          systemInstruction: getAiSystemInstruction(type === "presentation" ? "presentation" : "tasks"),
        },
      });
      if (!response.text) throw new Error("Gemini бос жауап қайтарды.");
      const output = outputSchema.parse(JSON.parse(response.text));
      if (output.sections.length !== count) {
        throw new Error(`Күтілгені ${count}, алынғаны ${output.sections.length} материал.`);
      }
      const { error: logError } = await supabase
        .from("ai_usage_logs")
        .update({
          status: "complete",
          usage_metadata: { count, sections: output.sections.length },
        })
        .eq("id", usage.id)
        .eq("teacher_id", user.id);
      if (logError) throw new ApiError("Нәтиже жасалды, бірақ AI журналына жазылмады.", 503);
      return Response.json(output);
    } catch (error) {
      await supabase
        .from("ai_usage_logs")
        .update({ status: "failed" })
        .eq("id", usage.id)
        .eq("teacher_id", user.id);
      logSafeError("Gemini structured generation failed", error);
      if (error instanceof ApiError) throw error;
      throw new ApiError("Gemini талапқа сай материал жасай алмады. Форманы нақтылап, қайта көріңіз.", 502);
    }
  } catch (error) {
    return errorResponse(error);
  }
}
