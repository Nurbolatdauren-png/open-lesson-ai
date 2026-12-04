import { z } from "zod";

export class StructuredOutputError extends Error {
  constructor() {
    super("AI response did not match the requested structure.");
    this.name = "StructuredOutputError";
  }
}

// Scan delimiters while respecting escaped quotes and braces inside JSON strings.
export function extractJsonObject(text: string): string {
  if (!text.trim() || text.length > 1_000_000) throw new StructuredOutputError();
  const start = text.indexOf("{");
  if (start < 0) throw new StructuredOutputError();
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let index = start; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === "{") depth++;
    else if (char === "}" && --depth === 0) return text.slice(start, index + 1);
  }
  throw new StructuredOutputError();
}

export function parseStructuredOutput<T>(text: string, schema: z.ZodType<T>, finishReason: string | null): T {
  if (finishReason && !["stop", "end_turn", "stop_sequence"].includes(finishReason)) {
    throw new StructuredOutputError();
  }
  try {
    return schema.parse(JSON.parse(extractJsonObject(text)));
  } catch {
    // Never put generated text or Zod input values into logs or repair prompts.
    throw new StructuredOutputError();
  }
}

export async function generateStructured<T>(options: {
  schema: z.ZodType<T>;
  signal: AbortSignal;
  complete: (repair: boolean, signal: AbortSignal) => Promise<{ content: string; finishReason: string | null }>;
  validate?: (value: T) => T;
}): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    options.signal.throwIfAborted();
    // Transport failures are deliberately not retried (payment, rate limit, outage).
    const result = await options.complete(attempt === 1, options.signal);
    options.signal.throwIfAborted();
    try {
      const value = parseStructuredOutput(result.content, options.schema, result.finishReason);
      return options.validate ? options.validate(value) : value;
    } catch (error) {
      if (attempt === 1) throw error;
    }
  }
  throw new StructuredOutputError();
}
