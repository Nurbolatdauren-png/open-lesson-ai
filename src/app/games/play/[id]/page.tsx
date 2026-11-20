"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Gamepad2 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import VowelsConsonantsGame from "@/components/games/vowels-consonants-game";
import type { PublicGame } from "@/lib/games/types";

export default function PlaySavedGamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { locale } = useApp();
  const text = translations[locale].games;
  const [game, setGame] = useState<PublicGame | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "notfound" | "error">("loading");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch(`/api/games/public/${encodeURIComponent(id)}`, { cache: "no-store" });
        if (!active) return;
        if (response.status === 404 || response.status === 400) {
          setStatus("notfound");
          return;
        }
        if (!response.ok) {
          setStatus("error");
          return;
        }
        const result: unknown = await response.json();
        if (!result || typeof result !== "object" || !("game" in result)) {
          setStatus("error");
          return;
        }
        const candidate = result.game as PublicGame;
        if (!candidate || !Array.isArray(candidate.words) || candidate.words.length === 0) {
          setStatus("notfound");
          return;
        }
        setGame(candidate);
        setStatus("ready");
      } catch {
        if (active) setStatus("error");
      }
    }
    void load();
    return () => { active = false; };
  }, [id]);

  if (status === "loading") {
    return (
      <div className="game-field mx-auto max-w-3xl p-6 sm:p-10">
        <div className="flex flex-col items-center gap-6 py-10">
          <div className="game-skeleton h-32 w-32 rounded-full sm:h-44 sm:w-44" />
          <div className="game-skeleton h-10 w-48" />
          <p className="text-sm font-semibold text-slate-500" role="status">{text.preparingWords}</p>
        </div>
      </div>
    );
  }

  if (status !== "ready" || !game) {
    return (
      <div className="game-field game-result-enter mx-auto max-w-xl p-8 text-center sm:p-12">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm">
          <Gamepad2 size={30} />
        </span>
        <h1 className="mt-5 text-2xl font-extrabold text-navy">
          {status === "notfound" ? text.notFound : text.loadError}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          {status === "notfound" ? text.notFoundHint : text.loadError}
        </p>
        <Link
          href="/games"
          className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#244B36] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#1A3928]"
        >
          <ArrowLeft size={16} /> {text.backToGames}
        </Link>
      </div>
    );
  }

  return (
    <VowelsConsonantsGame
      fixedWords={game.words}
      count={game.words.length}
      grade={game.settings.grade}
      category={game.settings.category}
      title={game.title}
    />
  );
}
