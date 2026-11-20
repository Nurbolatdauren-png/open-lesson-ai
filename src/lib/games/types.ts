import type { GameCategory } from "./word-bank.ts";

export type GameType = "vowels-consonants";

export interface GameWord {
  word: string;
  emoji: string;
}

export interface GameSettings {
  grade: number;
  category: GameCategory;
  count: number;
}

export interface SavedGame {
  id: string;
  type: GameType;
  title: string;
  settings: GameSettings;
  words: GameWord[];
  isPublic: boolean;
  createdAt: string;
}

/** Публичная игра без данных владельца. */
export interface PublicGame {
  id: string;
  type: GameType;
  title: string;
  settings: GameSettings;
  words: GameWord[];
}

export type { GameCategory };
