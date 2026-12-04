import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import {
  type AiMessage,
  createLareperStream,
  getAiRuntimeStatus,
  lareperErrorMessage,
  LareperError,
  readLareperStream,
} from "@/lib/ai/lareper";
import { getAiSystemInstruction, getProfileLocale } from "@/lib/ai/prompts";
import { getAiUsageClient, startAiUsage } from "@/lib/ai/rate-limit";
import { logSafeError } from "@/lib/supabase/diagnostics";
import { createUserNotification } from "@/lib/supabase/notifications";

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
    const locale = await getProfileLocale(supabase, user.id);
    const aiStatus = getAiRuntimeStatus();
    if (!aiStatus.configured) {
      throw new ApiError("Сервердегі Lareper API конфигурациясы (кілт, URL немесе модель) бапталмаған.", 503);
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

    const usage = await startAiUsage(supabase, user.id, aiStatus.model || "unknown", "chat", { mode });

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
      await getAiUsageClient().from("ai_usage_logs").update({ status: "failed" }).eq("id", usage.id);
      throw new ApiError("Хабарламаны сақтау мүмкін болмады.", 503);
    }

    const messages: AiMessage[] = [
      { role: "system", content: getAiSystemInstruction(mode, locale) },
      ...(priorMessages || []).map((item): AiMessage => ({
        role: item.role === "assistant" ? "assistant" : "user",
        content: item.content,
      })),
      { role: "user", content: message },
    ];

    const abortController = new AbortController();
    const onAbort = () => abortController.abort(request.signal.reason);
    const streamTimeout = setTimeout(() => {
      abortController.abort(new DOMException("Lareper request timed out.", "TimeoutError"));
    }, 120_000);
    request.signal.addEventListener("abort", onAbort, { once: true });

    let generation: Awaited<ReturnType<typeof createLareperStream>>;
    try {
      generation = await createLareperStream(messages, abortController.signal);
    } catch (error) {
      clearTimeout(streamTimeout);
      request.signal.removeEventListener("abort", onAbort);
      await supabase.from("ai_messages").update({ status: "failed" }).eq("id", userMessage.id).eq("teacher_id", user.id);
      await getAiUsageClient().from("ai_usage_logs").update({ status: "failed" }).eq("id", usage.id);
      await createUserNotification(supabase, {
        userId: user.id,
        kind: "ai_error",
        title: "AI чат жауабын бастау мүмкін болмады",
        body: "Lareper қосылымын тексеріп, хабарламаны қайта жіберіңіз.",
        href: "/ai-chat",
        metadata: { operation: "chat" },
      });
      logSafeError("Lareper chat request failed", error);
      throw new ApiError(
        error instanceof LareperError
          ? lareperErrorMessage(error, "chat")
          : "Lareper сұрауын бастау мүмкін болмады. Кейінірек қайталаңыз.",
        error instanceof LareperError && (error.status === 402 || error.status === 429) ? error.status : 502,
      );
    }

    const conversation = id;
    let cancelled = false;
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        let responseText = "";
        try {
          controller.enqueue(encoder.encode(sse("meta", { conversationId: conversation })));
          for await (const text of readLareperStream(generation.stream, generation.provider, abortController.signal)) {
            if (abortController.signal.aborted || cancelled) break;
            if (!text) continue;
            responseText += text;
            controller.enqueue(encoder.encode(sse("token", { text })));
          }
          if (cancelled || abortController.signal.aborted) {
            await getAiUsageClient().from("ai_usage_logs").update({ status: "cancelled" }).eq("id", usage.id);
            return;
          }
          if (!responseText.trim()) throw new Error("Lareper бос жауап қайтарды.");

          const { error: saveError } = await supabase.from("ai_messages").insert({
            conversation_id: conversation,
            teacher_id: user.id,
            role: "assistant",
            content: responseText,
            status: "complete",
            attachments: [],
            metadata: { model: aiStatus.model },
          });
          if (saveError) throw new Error("AI жауабы жасалды, бірақ Supabase-та сақталмады.");

          await supabase.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversation).eq("teacher_id", user.id);
          await getAiUsageClient().from("ai_usage_logs").update({
            status: "complete",
            usage_metadata: { mode, responseCharacters: responseText.length },
          }).eq("id", usage.id);
          controller.enqueue(encoder.encode(sse("done", { conversationId: conversation })));
          controller.close();
        } catch (error) {
          await getAiUsageClient().from("ai_usage_logs").update({ status: "failed" }).eq("id", usage.id);
          await createUserNotification(supabase, {
            userId: user.id,
            kind: "ai_error",
            title: "AI чат жауабы аяқталмады",
            body: "Жауапты қайта сұрап көріңіз.",
            href: "/ai-chat",
            metadata: { operation: "chat" },
          });
          logSafeError("Lareper chat stream failed", error);
          if (!cancelled) {
            controller.enqueue(encoder.encode(sse("error", {
              message: error instanceof LareperError
                ? lareperErrorMessage(error, "chat")
                : "Lareper жауабын алу мүмкін болмады. Кейінірек қайталаңыз.",
            })));
            controller.close();
          }
        } finally {
          clearTimeout(streamTimeout);
          request.signal.removeEventListener("abort", onAbort);
        }
      },
      cancel() {
        cancelled = true;
        clearTimeout(streamTimeout);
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
