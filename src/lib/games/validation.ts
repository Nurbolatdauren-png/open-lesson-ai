import { z } from "zod";
import { classifyWord, normalizeWord } from "../kazakh-letters.ts";
import type { GameWord, GameSettings, PublicGame, SavedGame } from "./types.ts";
import type { Json } from "../supabase/database.types.ts";

export const gameWordSchema = z.object({
  word: z.string().min(1).max(24),
  emoji: z.string().min(1).max(16),
});

export const gameSettingsSchema = z.object({
  grade: z.number().int().min(1).max(4),
  category: z.enum([
    "аралас", "жануарлар", "жемістер мен көкөністер", "мектеп",
    "табиғат", "тағам", "көлік", "үй мен отбасы",
  ]),
  count: z.number().int().min(1).max(20),
});

export const createGameSchema = z.object({
  type: z.literal("vowels-consonants"),
  title: z.string().trim().max(120).optional(),
  settings: gameSettingsSchema,
  words: z.array(gameWordSchema).min(1).max(20),
  isPublic: z.boolean().optional().default(true),
});

export const updateGameSchema = z.object({
  title: z.string().trim().max(120).optional(),
  settings: gameSettingsSchema.optional(),
  words: z.array(gameWordSchema).min(1).max(20).optional(),
  isPublic: z.boolean().optional(),
});

export class GameValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GameValidationError";
  }
}

/** Валидирует слова: каждое проходит classifyWord, без дубликатов. */
export function validateGameWords(words: GameWord[]): GameWord[] {
  const seen = new Set<string>();
  const result: GameWord[] = [];
  for (const item of words) {
    const word = normalizeWord(item.word.trim());
    if (!word) throw new GameValidationError("Сөз бос болмауы керек.");
    try {
      classifyWord(word);
    } catch {
      throw new GameValidationError(`«${item.word}» сөзі жарамсыз. Тек қазақ кириллицасы, ь/ъ жоқ.`);
    }
    if (seen.has(word)) continue;
    seen.add(word);
    result.push({ word, emoji: item.emoji.trim() || "❓" });
  }
  if (result.length === 0) throw new GameValidationError("Кемінде бір сөз қажет.");
  return result;
}

interface GameRow {
  id: string;
  owner_id: string;
  type: string;
  title: string;
  settings: Json;
  words: Json;
  is_public: boolean;
  created_at: string;
}

function parseSettings(value: Json): GameSettings {
  const parsed = gameSettingsSchema.safeParse(value);
  if (!parsed.success) {
    return { grade: 1, category: "аралас", count: 10 };
  }
  return parsed.data;
}

function parseWords(value: Json): GameWord[] {
  const parsed = z.array(gameWordSchema).safeParse(value);
  if (!parsed.success) return [];
  return parsed.data;
}

export function rowToSavedGame(row: GameRow): SavedGame {
  return {
    id: row.id,
    type: "vowels-consonants",
    title: row.title,
    settings: parseSettings(row.settings),
    words: parseWords(row.words),
    isPublic: row.is_public,
    createdAt: row.created_at,
  };
}

export function rowToPublicGame(row: GameRow): PublicGame {
  return {
    id: row.id,
    type: "vowels-consonants",
    title: row.title,
    settings: parseSettings(row.settings),
    words: parseWords(row.words),
  };
}
