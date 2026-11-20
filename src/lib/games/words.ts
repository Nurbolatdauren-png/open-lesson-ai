import "server-only";
import { z } from "zod";
import { createLareperCompletion } from "../ai/lareper.ts";
import { classifyWord, normalizeWord } from "../kazakh-letters.ts";
import { pickBankWords } from "./word-bank.ts";
import type { GameCategory } from "./word-bank.ts";
import type { GameWord } from "./types.ts";

export const wordsRequestSchema = z.object({
  type: z.literal("vowels-consonants"),
  grade: z.number().int().min(1).max(4),
  category: z.enum([
    "аралас",
    "жануарлар",
    "жемістер мен көкөністер",
    "мектеп",
    "табиғат",
    "тағам",
    "көлік",
    "үй мен отбасы",
  ]),
  count: z.number().int().min(1).max(20),
  exclude: z.array(z.string().max(40)).max(50).default([]),
});

export type WordsRequest = z.infer<typeof wordsRequestSchema>;

const aiWordsSchema = z.object({
  words: z.array(z.object({
    word: z.string().min(1).max(24),
    emoji: z.string().min(1).max(16),
  })).max(40),
});

export const AI_TIMEOUT_MS = 20_000; // используется в AbortSignal.timeout(AI_TIMEOUT_MS)

const gradeLength: Record<number, string> = {
  1: "2–4",
  2: "3–5",
  3: "4–6",
  4: "5–8",
};

function buildPrompt(input: WordsRequest): string {
  const categoryLine = input.category === "аралас"
    ? "Категория: аралас (әртүрлі тақырыптардан)."
    : `Категория: ${input.category}. Барлық сөз осы категорияға сәйкес болсын.`;
  return [
    "Ты — методист начальной школы Казахстана.",
    "",
    `Сгенерируй ${input.count} правильных казахских слов для образовательной игры на определение гласных и согласных звуков.`,
    "",
    "Требования:",
    "- только правильные казахские слова;",
    "- только кириллица;",
    "- строчные буквы;",
    "- именительный падеж;",
    "- единственное число;",
    "- понятные детям существительные;",
    "- без имён собственных;",
    "- без сокращений;",
    "- без слов с ь и ъ;",
    "- каждое слово должно хорошо представляться одним emoji;",
    "- слова не должны повторяться;",
    input.exclude.length ? `- не используй слова из списка: ${input.exclude.join(", ")};` : "- слова должны быть разнообразными;",
    `- ${categoryLine}`,
    `- примерная длина для ${input.grade} класса: ${gradeLength[input.grade]} буквы.`,
    "",
    "Ответ строго в JSON без Markdown и пояснений:",
    '{"words":[{"word":"сиыр","emoji":"🐄"}]}',
  ].join("\n");
}

/** Снимает Markdown-обёртку и извлекает JSON-объект. */
export function extractJson(text: string): unknown {
  let candidate = text.trim().replace(/^\uFEFF/, "");
  const fenced = candidate.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) candidate = fenced[1].trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no-json");
  return JSON.parse(candidate.slice(start, end + 1));
}

/** Валидирует и очищает слова AI: дедуп, exclude, classifyWord. */
export function sanitizeAiWords(
  raw: unknown,
  exclude: string[],
): GameWord[] {
  const parsed = aiWordsSchema.safeParse(raw);
  if (!parsed.success) return [];
  const excludeSet = new Set(exclude.map((w) => normalizeWord(w)));
  const seen = new Set<string>();
  const result: GameWord[] = [];
  for (const item of parsed.data.words) {
    const word = normalizeWord(item.word.trim());
    if (!word || seen.has(word) || excludeSet.has(word)) continue;
    try {
      classifyWord(word);
    } catch {
      continue;
    }
    seen.add(word);
    result.push({ word, emoji: item.emoji.trim() || "❓" });
  }
  return result;
}

export interface GenerateResult {
  words: GameWord[];
  source: "ai" | "bank";
}

/** Дополняет результат банком до count, без дубликатов. */
export function topUpWithBank(
  words: GameWord[],
  input: WordsRequest,
): GameWord[] {
  if (words.length >= input.count) return words.slice(0, input.count);
  const exclude = [...input.exclude, ...words.map((w) => w.word)];
  const extra = pickBankWords({
    category: input.category,
    grade: input.grade,
    count: input.count - words.length,
    exclude,
  });
  return [...words, ...extra].slice(0, input.count);
}

/**
 * Генерирует пачку слов через AI с fallback на банк.
 * Никогда не бросает: при любой ошибке AI возвращает банк.
 */
export async function generateGameWords(input: WordsRequest): Promise<GenerateResult> {
  // Таймаут 20 секунд: AbortSignal.timeout(20_000) прерывает ожидание,
  // даже если внутренняя обёртка Lareper ждёт дольше.
  const timeoutSignal = AbortSignal.timeout(AI_TIMEOUT_MS); // AI_TIMEOUT_MS = 20_000
  try {
    const text = await Promise.race([
      createLareperCompletion(
        [{ role: "user", content: buildPrompt(input) }],
        { json: true, maxTokens: 1200, temperature: 0.7 },
      ),
      new Promise<never>((_, reject) => {
        timeoutSignal.addEventListener("abort", () => reject(new Error("ai-timeout")), { once: true });
      }),
    ]);
    if (!text) throw new Error("empty-ai");
    const aiWords = sanitizeAiWords(extractJson(text), input.exclude);
    if (aiWords.length === 0) throw new Error("no-valid-ai-words");
    const words = topUpWithBank(aiWords, input);
    // Если AI дал меньше половины — считаем источником банк (честная статистика).
    return { words, source: aiWords.length >= Math.ceil(input.count / 2) ? "ai" : "bank" };
  } catch {
    return {
      words: pickBankWords({
        category: input.category,
        grade: input.grade,
        count: input.count,
        exclude: input.exclude,
      }),
      source: "bank",
    };
  }
}

export function isGameCategory(value: string): value is GameCategory {
  return (GAME_CATEGORY_VALUES as readonly string[]).includes(value);
}

const GAME_CATEGORY_VALUES: readonly GameCategory[] = [
  "аралас", "жануарлар", "жемістер мен көкөністер", "мектеп",
  "табиғат", "тағам", "көлік", "үй мен отбасы",
];
