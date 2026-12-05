"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import VowelsConsonantsGame from "@/components/games/vowels-consonants-game";
import { GAME_CATEGORIES, GAME_WORD_COUNTS } from "@/lib/games/registry";
import type { GameCategory } from "@/lib/games/types";

function GameWithParams() {
  const params = useSearchParams();
  const gradeParam = Number(params.get("grade"));
  const grade = gradeParam >= 1 && gradeParam <= 4 ? gradeParam : 1;
  const categoryParam = params.get("category") || "аралас";
  const category: GameCategory = (GAME_CATEGORIES as readonly string[]).includes(categoryParam)
    ? (categoryParam as GameCategory)
    : "аралас";
  const countParam = Number(params.get("count"));
  const count = GAME_WORD_COUNTS.includes(countParam) ? countParam : 10;

  return <VowelsConsonantsGame grade={grade} category={category} count={count} />;
}

export default function VowelsConsonantsPage() {
  return (
    <Suspense fallback={null}>
      <GameWithParams />
    </Suspense>
  );
}
