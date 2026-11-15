import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import { getGeminiClient, GEMINI_TEXT_MODEL } from "@/lib/ai/gemini";
import { getAiSystemInstruction } from "@/lib/ai/prompts";
import { startAiUsage } from "@/lib/ai/rate-limit";
import { logSafeError } from "@/lib/supabase/diagnostics";

const requestSchema = z.object({
  conversationId: z.uuid().nullable().optional(),
  message: z.string().trim().min(1).max(8000),
  mode: z.enum(["assistant", "lesson_plan", "open_lesson", "tasks", "presentation", "document"]).default("assistant"),
});

function sse(event: string, data: unknown) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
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
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Хабарлама деректерін тексеріңіз.", 400);

    const { conversationId, message, mode } = parsed.data;
    let id = conversationId;
    if (id) {
      const { data: existing, error } = await supabase
        .from("ai_conversations")
        .select("id")
        .eq("id", id)
        .eq("teacher_id", user.id)
        .maybeSingle();
      if (error) throw new ApiError("Диалогты тексеру мүмкін болмады.", 503);
      if (!existing) throw new ApiError("Диалог табылмады немесе оған қол жеткізуге рұқсат жоқ.", 404);
      const { error: modeError } = await supabase
        .from("ai_conversations")
        .update({ mode })
        .eq("id", id)
        .eq("teacher_id", user.id);
      if (modeError) throw new ApiError("Диалог режимін сақтау мүмкін болмады.", 503);
    } else {
      const title = message.replace(/\s+/g, " ").slice(0, 80);
      const { data: created, error } = await supabase
        .from("ai_conversations")
        .insert({ teacher_id: user.id, title, mode, context: {} })
        .select("id")
        .single();
      if (error || !created) throw new ApiError("Жаңа диалогты сақтау мүмкін болмады. Supabase миграциясын тексеріңіз.", 503);
      id = created.id;
    }

    const { data: priorMessages, error: historyError } = await supabase
      .from("ai_messages")
      .select("role, content")
      .eq("conversation_id", id)
      .eq("teacher_id", user.id)
      .eq("status", "complete")
      .order("created_at", { ascending: true })
      .limit(40);
    if (historyError) throw new ApiError("Диалог тарихын оқу мүмкін болмады.", 503);

    const usage = await startAiUsage(supabase, user.id, GEMINI_TEXT_MODEL, "chat", { mode });

    const { data: userMessage, error: userMessageError } = await supabase.from("ai_messages").insert({
      conversation_id: id,
      teacher_id: user.id,
      role: "user",
      content: message,
      status: "complete",
      attachments: [],
      metadata: { mode },
    }).select("id").single();
    if (userMessageError || !userMessage) {
      await supabase.from("ai_usage_logs").update({ status: "failed" }).eq("id", usage.id);
      throw new ApiError("Хабарламаны сақтау мүмкін болмады.", 503);
    }

    const history = (priorMessages || []).map((item) => ({
      role: item.role === "assistant" ? "model" : "user",
      parts: [{ text: item.content }],
    }));
    history.push({ role: "user", parts: [{ text: message }] });

    const abortController = new AbortController();
    const onAbort = () => abortController.abort(request.signal.reason);
    request.signal.addEventListener("abort", onAbort, { once: true });

    let generation: AsyncGenerator<{ text?: string | undefined }>;
    try {
      generation = await getGeminiClient().models.generateContentStream({
        model: GEMINI_TEXT_MODEL,
        contents: history,
        config: {
          systemInstruction: getAiSystemInstruction(mode),
          maxOutputTokens: 4096,
          abortSignal: abortController.signal,
        },
      });
    } catch {
      request.signal.removeEventListener("abort", onAbort);
      await supabase.from("ai_messages").update({ status: "failed" }).eq("id", userMessage.id).eq("teacher_id", user.id);
      await supabase.from("ai_usage_logs").update({ status: "failed" }).eq("id", usage.id);
      throw new ApiError("Gemini сұрауын бастау мүмкін болмады. API кілтін, модель қолжетімділігін және квотаны тексеріңіз.", 502);
    }

    const conversation = id;
    let cancelled = false;
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        let responseText = "";
        try {
          controller.enqueue(encoder.encode(sse("meta", { conversationId: conversation })));
          for await (const chunk of generation) {
            if (abortController.signal.aborted || cancelled) break;
            const text = chunk.text || "";
            if (!text) continue;
            responseText += text;
            controller.enqueue(encoder.encode(sse("token", { text })));
          }
          if (cancelled || abortController.signal.aborted) {
            await supabase.from("ai_usage_logs").update({ status: "cancelled" }).eq("id", usage.id);
            return;
          }
          if (!responseText.trim()) throw new Error("Gemini бос жауап қайтарды.");

          const { error: saveError } = await supabase.from("ai_messages").insert({
            conversation_id: conversation,
            teacher_id: user.id,
            role: "assistant",
            content: responseText,
            status: "complete",
            attachments: [],
            metadata: { model: GEMINI_TEXT_MODEL },
          });
          if (saveError) throw new Error("AI жауабы жасалды, бірақ Supabase-та сақталмады.");

          await supabase.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversation).eq("teacher_id", user.id);
          await supabase.from("ai_usage_logs").update({
            status: "complete",
            usage_metadata: { mode, responseCharacters: responseText.length },
          }).eq("id", usage.id);
          controller.enqueue(encoder.encode(sse("done", { conversationId: conversation })));
          controller.close();
        } catch (error) {
          await supabase.from("ai_usage_logs").update({ status: "failed" }).eq("id", usage.id);
          logSafeError("Gemini chat stream failed", error);
          if (!cancelled) {
            controller.enqueue(encoder.encode(sse("error", {
              message: error instanceof Error ? error.message : "Gemini жауабын алу мүмкін болмады.",
            })));
            controller.close();
          }
        } finally {
          request.signal.removeEventListener("abort", onAbort);
        }
      },
      cancel() {
        cancelled = true;
        abortController.abort();
      },
    });

    return new Response(body, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
