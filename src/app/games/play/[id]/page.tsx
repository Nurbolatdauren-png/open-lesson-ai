"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Gamepad2 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { legacyGameTranslations } from "@/lib/games/translations";
import VowelsConsonantsGame from "@/components/games/vowels-consonants-game";
import type { PublicGame } from "@/lib/games/types";

export default function PlaySavedGamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { locale } = useApp();
  const text = legacyGameTranslations[locale];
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
      <div className="mx-auto max-w-3xl">
        <div className="ui-panel flex flex-col items-center gap-6 p-8 sm:p-12" style={{ background: "#EAF1F8" }}>
          <div className="game-skeleton h-32 w-32 rounded-full sm:h-44 sm:w-44" />
          <div className="game-skeleton h-10 w-48" />
          <p className="text-[14px] font-semibold" style={{ color: "#4A6076" }} role="status">{text.preparingWords}</p>
        </div>
      </div>
    );
  }

  if (status !== "ready" || !game) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="ui-panel game-result-enter p-8 text-center sm:p-12">
          <span
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-[18px]"
            style={{ background: "var(--color-accent-soft)", color: "var(--color-accent-soft-fg)" }}
          >
            <Gamepad2 size={30} aria-hidden />
          </span>
          <h1 className="mt-5 text-[24px] font-extrabold tracking-tight" style={{ color: "var(--color-fg)" }}>
            {status === "notfound" ? text.notFound : text.loadError}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed" style={{ color: "var(--color-fg-muted)" }}>
            {status === "notfound" ? text.notFoundHint : text.loadError}
          </p>
          <Link
            href="/games"
            className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-[10px] px-6 text-[14px] font-bold"
            style={{ background: "var(--color-accent)", color: "var(--color-accent-fg)" }}
          >
            <ArrowLeft size={16} aria-hidden /> {text.backToGames}
          </Link>
        </div>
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
