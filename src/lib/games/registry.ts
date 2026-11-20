import type { GameCategory } from "./word-bank.ts";
import type { GameType } from "./types.ts";

export interface GameDefinition {
  id: GameType;
  titleKey: string;
  descriptionKey: string;
  grades: number[];
  route: string;
}

export const GAME_REGISTRY: readonly GameDefinition[] = [
  {
    id: "vowels-consonants",
    titleKey: "vowelsTitle",
    descriptionKey: "vowelsDesc",
    grades: [1, 2, 3, 4],
    route: "/games/vowels-consonants",
  },
];

export const GAME_CATEGORIES: readonly GameCategory[] = [
  "аралас",
  "жануарлар",
  "жемістер мен көкөністер",
  "мектеп",
  "табиғат",
  "тағам",
  "көлік",
  "үй мен отбасы",
];

export const GAME_WORD_COUNTS: readonly number[] = [5, 10, 15, 20];

export function getGameDefinition(id: string): GameDefinition | undefined {
  return GAME_REGISTRY.find((game) => game.id === id);
}
