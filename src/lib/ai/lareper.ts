import "server-only";
import { z } from "zod";

export type AiProvider = "openai" | "anthropic";
export type AiMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type LareperCompletionResult = {
  content: string;
  model: string;
  finishReason: string | null;
  httpStatus: number;
  contentLength: number;
};

const defaultOpenAiBaseUrl = "https://lareper.store/v1";
const defaultOpenAiModel = "deepseek-v4.1-flash";
const requestTimeoutMs = 120_000;
const maxGeneratedImageBase64Length = Math.ceil((10 * 1024 * 1024) / 3) * 4;

export class LareperError extends Error {
  readonly status: number;
  readonly generationId?: string;
  readonly detail?: string;

  constructor(
    status: number,
    generationId?: string,
    detail?: string,
  ) {
    super(`Lareper request failed with HTTP ${status}.`);
    this.name = "LareperError";
    this.status = status;
    this.generationId = generationId;
    this.detail = detail;
  }
}

export class LareperCompletionError extends Error {
  readonly httpStatus: number;
  readonly model: string;
  readonly validationErrors: string[];

  constructor(
    httpStatus: number,
    model: string,
    validationErrors: string[],
  ) {
    super("Lareper returned an invalid completion response.");
    this.name = "LareperCompletionError";
    this.httpStatus = httpStatus;
    this.model = model;
    this.validationErrors = validationErrors;
  }
}

export class LareperConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LareperConfigurationError";
  }
}

export function parseLareperJsonObject(content: string): unknown {
  let candidate = content.trim().replace(/^\uFEFF/, "");
  const fenced = candidate.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced?.[1]) candidate = fenced[1].trim();

  const start = candidate.indexOf("{");
  if (start < 0) throw new SyntaxError("JSON object not found");

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < candidate.length; index += 1) {
    const character = candidate[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === "\"") inString = false;
      continue;
    }
    if (character === "\"") inString = true;
    else if (character === "{") depth += 1;
    else if (character === "}") {
      depth -= 1;
      if (depth === 0) {
        return JSON.parse(candidate.slice(start, index + 1));
      }
    }
  }
  throw new SyntaxError("Incomplete JSON object");
}

function provider(): AiProvider {
  const configured = process.env.AI_PROVIDER?.trim();
  if (configured && configured !== "openai") {
    throw new LareperConfigurationError("Тек OpenAI-compatible Lareper конфигурациясы қолданылады.");
  }
  return "openai";
}

function getBaseUrl(selectedProvider: AiProvider) {
  const configured = selectedProvider === "openai"
    ? process.env.OPENAI_BASE_URL?.trim() || defaultOpenAiBaseUrl
    : process.env.ANTHROPIC_BASE_URL?.trim() || "https://api.lareper.store";
  let url: URL;
  try {
    url = new URL(configured);
  } catch {
    throw new LareperConfigurationError("Lareper API base URL жарамсыз.");
  }
  const expectedHost = selectedProvider === "openai" ? "lareper.store" : "api.lareper.store";
  if (url.protocol !== "https:" || url.hostname !== expectedHost || url.port || url.username || url.password || url.search || url.hash) {
    throw new LareperConfigurationError(`Lareper API үшін ресми https://${expectedHost} мекенжайын пайдаланыңыз.`);
  }
  const path = url.pathname.replace(/\/+$/, "");
  if (selectedProvider === "openai" && path !== "/v1") {
    throw new LareperConfigurationError("OpenAI-compatible Lareper API үшін OPENAI_BASE_URL=https://lareper.store/v1 орнатыңыз.");
  }
  return url.toString().replace(/\/+$/, "");
}

function getModel(selectedProvider: AiProvider) {
  if (selectedProvider !== "openai") {
    throw new LareperConfigurationError("Тек OpenAI-compatible Lareper конфигурациясы қолданылады.");
  }
  return defaultOpenAiModel;
}

function getApiKey(selectedProvider: AiProvider) {
  const key = selectedProvider === "openai"
    ? process.env.OPENAI_API_KEY?.trim()
    : process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) {
    const name = selectedProvider === "openai" ? "OPENAI_API_KEY" : "ANTHROPIC_API_KEY";
    throw new LareperConfigurationError(`Серверде ${name} бапталмаған.`);
  }
  return key;
}

export function getAiRuntimeStatus() {
  try {
    const selectedProvider = provider();
    getBaseUrl(selectedProvider);
    getApiKey(selectedProvider);
    const model = getModel(selectedProvider);
    return {
      configured: true,
      provider: selectedProvider,
      model,
      imageConfigured: selectedProvider === "openai" && Boolean(process.env.OPENAI_IMAGE_MODEL?.trim()),
    };
  } catch {
    return {
      configured: false,
      provider: process.env.AI_PROVIDER?.trim() || "openai",
      model: null,
      imageConfigured: false,
    };
  }
}

export function lareperErrorMessage(error: unknown, task: "text" | "image" | "chat" | "models" = "text") {
  if (error instanceof LareperConfigurationError) return error.message;
  if (!(error instanceof LareperError)) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      return "Lareper сұрауының уақыты аяқталды. Кейінірек қайталаңыз.";
    }
    return task === "image"
      ? "Lareper сурет жасау API-і қолжетімсіз немесе бұл функция провайдерде қолдау таппайды."
      : "Lareper AI API-іне қосылу мүмкін болмады. Сервер конфигурациясы мен желіні тексеріңіз.";
  }

  let message: string;
  if (error.status === 401) message = "Lareper API кілті қабылданбады. Сервердегі кілтті тексеріңіз.";
  else if (error.status === 402) message = "Lareper аккаунтындағы баланс немесе төлем баптауларын тексеріңіз.";
  else if (error.status === 403) message = "Lareper сұрауға рұқсат бермеді. API кілті мен аккаунт рұқсаттарын тексеріңіз.";
  else if (error.status === 404) {
    message = task === "models"
      ? "Lareper бұл провайдер үшін /models тізімдеу бағытын ұсынбауы мүмкін."
      : "Таңдалған модель немесе API бағыты Lareper-де табылмады. Қолжетімді модельді тексеріңіз.";
  } else if (error.status === 429) message = "Lareper сұрау лимитіне жетті. Кейінірек қайталаңыз.";
  else if (error.status >= 500) message = "Lareper серверінде уақытша қате болды. Кейінірек қайталаңыз.";
  else message = "Lareper сұрауды қабылдамады. API нұсқасы, модель және сұрау пішімін тексеріңіз.";
  return error.detail ? `${message} ${error.detail}` : message;
}

function safeErrorDetail(value: unknown, apiKey: string) {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const nested = record.error && typeof record.error === "object"
    ? record.error as Record<string, unknown>
    : undefined;
  const candidate = typeof record.message === "string"
    ? record.message
    : typeof record.detail === "string"
      ? record.detail
      : typeof record.error === "string"
        ? record.error
        : nested && typeof nested.message === "string"
          ? nested.message
          : null;
  if (!candidate) return undefined;
  let sanitized = candidate.replace(/\s+/g, " ").trim();
  if (apiKey) sanitized = sanitized.split(apiKey).join("[redacted]");
  sanitized = sanitized.replace(/\b(?:sk-[A-Za-z0-9_-]{8,}|Bearer\s+\S+)/gi, "[redacted]");
  return sanitized.slice(0, 180) || undefined;
}

async function errorFromResponse(response: Response, selectedProvider: AiProvider) {
  let detail: string | undefined;
  try {
    detail = safeErrorDetail(await response.json(), getApiKey(selectedProvider));
  } catch {
    detail = undefined;
  }
  return new LareperError(response.status, response.headers.get("x-request-id") || undefined, detail);
}

function endpointUrl(selectedProvider: AiProvider, endpoint: "chat/completions" | "messages" | "models" | "images/generations") {
  const base = getBaseUrl(selectedProvider);
  const versionedBase = selectedProvider === "anthropic" && !base.endsWith("/v1")
    ? `${base}/v1`
    : base;
  return `${versionedBase}/${endpoint}`;
}

async function requestLareper(
  selectedProvider: AiProvider,
  endpoint: "chat/completions" | "messages" | "models" | "images/generations",
  body: unknown,
  signal: AbortSignal,
) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (selectedProvider === "openai") {
    headers.set("Authorization", `Bearer ${getApiKey(selectedProvider)}`);
  } else {
    headers.set("Authorization", `Bearer ${getApiKey(selectedProvider)}`);
    headers.set("anthropic-version", "2023-06-01");
  }
  const response = await fetch(endpointUrl(selectedProvider, endpoint), {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal,
    cache: "no-store",
  });
  if (!response.ok) throw await errorFromResponse(response, selectedProvider);
  return response;
}

async function fetchModels(selectedProvider: AiProvider) {
  const headers = new Headers();
  if (selectedProvider === "openai") {
    headers.set("Authorization", `Bearer ${getApiKey(selectedProvider)}`);
  } else {
    headers.set("Authorization", `Bearer ${getApiKey(selectedProvider)}`);
    headers.set("anthropic-version", "2023-06-01");
  }
  const response = await fetch(endpointUrl(selectedProvider, "models"), {
    headers,
    signal: AbortSignal.timeout(requestTimeoutMs),
    cache: "no-store",
  });
  if (!response.ok) throw await errorFromResponse(response, selectedProvider);
  const schema = z.object({
    data: z.array(z.object({ id: z.string() })),
  });
  let value: unknown;
  try {
    value = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error("Lareper /models жауабы жарамсыз JSON.");
    throw error;
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new Error("Lareper /models жауабы күтілген пішімде емес.");
  return parsed.data.data.map((item) => item.id);
}

export async function verifyLareperConnection() {
  const selectedProvider = provider();
  const model = getModel(selectedProvider);
  const models = await fetchModels(selectedProvider);
  return {
    provider: selectedProvider,
    model,
    modelsEndpointSupported: true,
    modelAvailable: models.includes(model),
    availableModels: models,
  };
}

function openAiMessages(messages: AiMessage[]) {
  return messages.map(({ role, content }) => ({ role, content }));
}

export async function createLareperCompletionWithMetadata(
  messages: AiMessage[],
  options: { json?: boolean; maxTokens?: number; temperature?: number } = {},
): Promise<LareperCompletionResult> {
  const selectedProvider = provider();
  const model = getModel(selectedProvider);
  const signal = AbortSignal.timeout(requestTimeoutMs);
  const response = selectedProvider === "openai"
    ? await requestLareper(selectedProvider, "chat/completions", {
      model,
      messages: openAiMessages(messages),
      ...(options.json ? { response_format: { type: "json_object" } } : {}),
      max_tokens: options.maxTokens ?? 8192,
      ...(options.temperature === undefined ? {} : { temperature: options.temperature }),
    }, signal)
    : await requestLareper(selectedProvider, "messages", {
      model,
      system: messages.filter((message) => message.role === "system").map((message) => message.content).join("\n\n"),
      messages: messages.filter((message) => message.role !== "system").map(({ role, content }) => ({ role, content })),
      max_tokens: options.maxTokens ?? 8192,
      ...(options.temperature === undefined ? {} : { temperature: options.temperature }),
    }, signal);

  let value: unknown;
  try {
    value = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new LareperCompletionError(response.status, model, ["$: provider response is not valid JSON"]);
    }
    throw error;
  }
  if (selectedProvider === "anthropic") {
    const parsed = z.object({
      content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
      stop_reason: z.string().nullable().optional(),
    }).safeParse(value);
    if (!parsed.success) {
      throw new LareperCompletionError(response.status, model, parsed.error.issues.slice(0, 12).map((issue) => {
        const path = issue.path.length ? issue.path.map(String).join(".") : "$";
        return `${path}: ${issue.code}`;
      }));
    }
    const content = parsed.data.content
      .filter((part) => part.type === "text" && typeof part.text === "string")
      .map((part) => part.text)
      .join("");
    return {
      content,
      model,
      finishReason: parsed.data.stop_reason || null,
      httpStatus: response.status,
      contentLength: content.length,
    };
  }
  const parsed = z.object({
    choices: z.array(z.object({
      finish_reason: z.string().nullable().optional(),
      message: z.object({
        content: z.union([
          z.string(),
          z.array(z.object({ type: z.string(), text: z.string().optional() })),
        ]).nullable().optional(),
      }).optional(),
    })),
  }).safeParse(value);
  if (!parsed.success) {
    throw new LareperCompletionError(response.status, model, parsed.error.issues.slice(0, 12).map((issue) => {
      const path = issue.path.length ? issue.path.map(String).join(".") : "$";
      return `${path}: ${issue.code}`;
    }));
  }
  const choice = parsed.data.choices[0];
  const responseContent = choice?.message?.content;
  const content = typeof responseContent === "string"
    ? responseContent
    : Array.isArray(responseContent)
      ? responseContent
      .filter((part) => part.type === "text" && typeof part.text === "string")
      .map((part) => part.text)
      .join("")
      : "";
  return {
    content,
    model,
    finishReason: choice?.finish_reason || null,
    httpStatus: response.status,
    contentLength: content.length,
  };
}

export async function createLareperCompletion(
  messages: AiMessage[],
  options: { json?: boolean; maxTokens?: number; temperature?: number } = {},
) {
  const result = await createLareperCompletionWithMetadata(messages, options);
  return result.content;
}

export async function createLareperStream(messages: AiMessage[], signal: AbortSignal) {
  const selectedProvider = provider();
  const model = getModel(selectedProvider);
  const response = selectedProvider === "openai"
    ? await requestLareper(selectedProvider, "chat/completions", {
      model,
      messages: openAiMessages(messages),
      stream: true,
      max_tokens: 4096,
    }, signal)
    : await requestLareper(selectedProvider, "messages", {
      model,
      system: messages.filter((message) => message.role === "system").map((message) => message.content).join("\n\n"),
      messages: messages.filter((message) => message.role !== "system").map(({ role, content }) => ({ role, content })),
      stream: true,
      max_tokens: 4096,
    }, signal);
  if (!response.body) throw new Error("Lareper мәтін ағынын қайтармады.");
  return { stream: response.body, provider: selectedProvider };
}

function streamTextFromEvent(provider: AiProvider, eventName: string, data: unknown) {
  if (provider === "anthropic") {
    const schema = z.object({
      type: z.string().optional(),
      delta: z.object({ type: z.string().optional(), text: z.string().optional() }).optional(),
      error: z.unknown().optional(),
    });
    const parsed = schema.safeParse(data);
    if (!parsed.success) throw new Error("Anthropic ағындық жауабы жарамсыз.");
    if (parsed.data.type === "error" || parsed.data.error !== undefined) throw new LareperError(502);
    return parsed.data.type === "content_block_delta" && parsed.data.delta?.type === "text_delta"
      ? parsed.data.delta.text || ""
      : "";
  }

  const schema = z.object({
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
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new Error("OpenAI-compatible ағындық жауабы жарамсыз.");
  if (parsed.data.error !== undefined || eventName === "error") throw new LareperError(502);
  const content = parsed.data.choices?.[0]?.delta?.content;
  if (typeof content === "string") return content;
  return Array.isArray(content)
    ? content.filter((part) => part.type === "text" && typeof part.text === "string").map((part) => part.text).join("")
    : "";
}

export async function* readLareperStream(
  stream: ReadableStream<Uint8Array>,
  selectedProvider: AiProvider,
  signal: AbortSignal,
): AsyncGenerator<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let eventName = "";

  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (line.startsWith(":")) continue;
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
          continue;
        }
        if (!line.startsWith("data:")) continue;
        const rawData = line.slice(5).trim();
        if (rawData === "[DONE]") return;
        let data: unknown;
        try {
          data = JSON.parse(rawData);
        } catch (error) {
          if (error instanceof SyntaxError) throw new Error("Lareper ағындық жауабы жарамсыз JSON.");
          throw error;
        }
        const text = streamTextFromEvent(selectedProvider, eventName, data);
        eventName = "";
        if (text) yield text;
      }
      if (done) return;
    }
  } finally {
    reader.releaseLock();
  }
}

export async function createLareperImage(prompt: string, aspectRatio: string, signal: AbortSignal) {
  const selectedProvider = provider();
  if (selectedProvider !== "openai") {
    throw new LareperConfigurationError("Lareper Anthropic-compatible API сурет генерациясына қолданылмайды.");
  }
  const model = process.env.OPENAI_IMAGE_MODEL?.trim();
  if (!model) {
    throw new LareperConfigurationError("Сурет генерациясы үшін сатушы растаған OPENAI_IMAGE_MODEL мәнін енгізіңіз.");
  }
  const response = await requestLareper(selectedProvider, "images/generations", {
    model,
    prompt: `${prompt}\n\nAspect ratio: ${aspectRatio}.`,
    n: 1,
    response_format: "b64_json",
  }, signal);
  let value: unknown;
  try {
    value = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error("Lareper сурет API-і жарамсыз JSON қайтарды.");
    throw error;
  }
  const parsed = z.object({
    data: z.array(z.object({
      b64_json: z.string().min(1).max(maxGeneratedImageBase64Length),
      revised_prompt: z.string().optional(),
    })).min(1),
  }).safeParse(value);
  if (!parsed.success) throw new Error("Lareper сурет API-і base64 суретті күтілген пішімде қайтармады.");
  return { base64: parsed.data.data[0].b64_json, model };
}
