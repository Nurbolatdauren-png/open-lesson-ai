import "server-only";
import { z } from "zod";

export const OPENROUTER_TEXT_MODEL =
  process.env.OPENROUTER_TEXT_MODEL?.trim() || "openai/gpt-4.1-mini";
export const OPENROUTER_IMAGE_MODEL =
  process.env.OPENROUTER_IMAGE_MODEL?.trim() || "recraft/recraft-v4.1-flash-v2";

const apiBaseUrl = "https://openrouter.ai/api/v1";

export class OpenRouterError extends Error {
  constructor(
    readonly status: number,
    readonly generationId?: string,
  ) {
    super(`OpenRouter request failed with HTTP ${status}.`);
    this.name = "OpenRouterError";
  }
}

export function isOpenRouterConfigured() {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim());
}

export function openRouterErrorMessage(error: unknown, task: "text" | "image" | "chat") {
  if (!(error instanceof OpenRouterError)) {
    return task === "image"
      ? "OpenRouter сурет генерациясы сәтсіз аяқталды. Кейінірек қайталаңыз."
      : "OpenRouter AI жауабын алу мүмкін болмады. Кейінірек қайталаңыз.";
  }

  if (error.status === 401 || error.status === 403) {
    return "OpenRouter API кілті жарамсыз немесе рұқсат жоқ. Сервер конфигурациясын тексеріңіз.";
  }
  if (error.status === 402) {
    return "OpenRouter балансын немесе төлем баптауларын тексеріңіз.";
  }
  if (error.status === 429) {
    return "OpenRouter сұрау лимитіне жетті. Кейінірек қайталаңыз.";
  }
  if (error.status === 400) {
    return "OpenRouter сұрауды қабылдамады. Таңдалған модель мен формат параметрлерін тексеріңіз.";
  }
  return task === "image"
    ? "OpenRouter сурет генерациясы уақытша қолжетімсіз."
    : "OpenRouter AI қызметі уақытша қолжетімсіз.";
}

export async function requestOpenRouter(
  path: "chat/completions" | "images",
  body: unknown,
  signal: AbortSignal,
) {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) throw new Error("OPENROUTER_API_KEY серверде бапталмаған.");

  const response = await fetch(`${apiBaseUrl}/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal,
    cache: "no-store",
  });
  if (!response.ok) {
    throw new OpenRouterError(
      response.status,
      response.headers.get("x-generation-id") || undefined,
    );
  }
  return response;
}

export async function readOpenRouterJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error("OpenRouter JSON жауабы жарамсыз.");
    throw error;
  }
}

const completionSchema = z.object({
  choices: z.array(z.object({
    message: z.object({
      content: z.union([
        z.string(),
        z.array(z.object({ type: z.string(), text: z.string().optional() })),
      ]).nullable().optional(),
    }).optional(),
  })),
});

export function openRouterCompletionText(value: unknown) {
  const parsed = completionSchema.safeParse(value);
  if (!parsed.success) throw new Error("OpenRouter жауабы жарамсыз пішімде қайтарылды.");
  const content = parsed.data.choices[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((part) => part.type === "text" && typeof part.text === "string")
      .map((part) => part.text)
      .join("");
  }
  return "";
}

const streamChunkSchema = z.object({
  choices: z.array(z.object({
    delta: z.object({
      content: z.union([
        z.string(),
        z.array(z.object({ type: z.string(), text: z.string().optional() })),
      ]).nullable().optional(),
    }).optional(),
  })).optional(),
  error: z.unknown().optional(),
});

function parseStreamLine(line: string) {
  if (line.startsWith(":") || !line.startsWith("data:")) return { done: false, text: "" };
  const data = line.slice(5).trim();
  if (data === "[DONE]") return { done: true, text: "" };

  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error("OpenRouter ағындық жауабы жарамсыз.");
    throw error;
  }
  const parsed = streamChunkSchema.safeParse(value);
  if (!parsed.success) throw new Error("OpenRouter ағындық жауабы жарамсыз пішімде қайтарылды.");
  if (parsed.data.error !== undefined) throw new OpenRouterError(502);

  const content = parsed.data.choices?.[0]?.delta?.content;
  const text = typeof content === "string"
    ? content
    : Array.isArray(content)
      ? content.filter((part) => part.type === "text" && typeof part.text === "string").map((part) => part.text).join("")
      : "";
  return { done: false, text };
}

export async function* readOpenRouterStream(
  stream: ReadableStream<Uint8Array>,
  signal: AbortSignal,
): AsyncGenerator<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";
      for (const line of lines) {
        const parsed = parseStreamLine(line);
        if (parsed.done) return;
        if (parsed.text) yield parsed.text;
      }
      if (done) {
        if (buffer) {
          const parsed = parseStreamLine(buffer);
          if (parsed.text) yield parsed.text;
        }
        return;
      }
    }
  } finally {
    reader.releaseLock();
  }
}
