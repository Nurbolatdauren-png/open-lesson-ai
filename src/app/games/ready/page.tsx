"use client";

import Link from "next/link";
import { ArrowLeft, Gamepad2, Play } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { GAME_REGISTRY } from "@/lib/games/registry";
import { Card, Badge } from "@/components/ui/feedback";

const PREVIEW = [
  { letter: "с", color: "#1E4ED8" },
  { letter: "и", color: "#C0314F" },
  { letter: "ы", color: "#C0314F" },
  { letter: "р", color: "#1E4ED8" },
];

export default function GamesReadyPage() {
  const { locale } = useApp();
  const text = translations[locale].games;

  return (
    <div className="mx-auto max-w-5xl">
      <header>
        <Link
          href="/games"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2 text-[13px] font-semibold transition-colors hover:bg-[var(--color-surface-3)]"
          style={{ color: "var(--color-fg-subtle)" }}
        >
          <ArrowLeft size={14} aria-hidden /> {text.backToGames}
        </Link>
        <h1 className="mt-2 text-[28px] font-extrabold tracking-tight sm:text-[34px]" style={{ color: "var(--color-fg)" }}>
          {text.readyTitle}
        </h1>
        <p className="mt-2 max-w-xl text-[14px] leading-6" style={{ color: "var(--color-fg-muted)" }}>{text.readySubtitle}</p>
      </header>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {GAME_REGISTRY.map((game) => (
          <Card key={game.id} className="flex flex-col overflow-hidden">
            {/* Превью игры — цвета игры не меняются */}
            <div className="game-field flex flex-col items-center gap-3 p-6" style={{ borderRadius: 0, border: 0, borderBottom: "1px solid var(--color-border)", boxShadow: "none" }}>
              <span className="game-emoji text-6xl" aria-hidden>🐄</span>
              <p className="text-[24px] font-black tracking-wide" style={{ color: "#0F2236" }}>сиыр</p>
              <div className="flex gap-2.5" aria-hidden>
                {PREVIEW.map((item, index) => (
                  <span key={index} className="flex flex-col items-center gap-1">
                    <span className="text-[15px] font-extrabold" style={{ color: "#0F2236" }}>{item.letter}</span>
                    <span className="h-8 w-8 rounded-full" style={{ background: item.color }} />
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-1 flex-col p-5">
              <div className="flex items-center gap-2">
                <Gamepad2 size={14} style={{ color: "var(--color-accent)" }} aria-hidden />
                <Badge tone="neutral">
                  {game.grades[0]}–{game.grades[game.grades.length - 1]} {text.classLabel}
                </Badge>
              </div>
              <h2 className="mt-2.5 text-[17px] font-bold leading-snug tracking-tight" style={{ color: "var(--color-fg)" }}>
                {text[game.titleKey as keyof typeof text] as string}
              </h2>
              <p className="mt-2 flex-1 text-[13px] leading-6" style={{ color: "var(--color-fg-muted)" }}>
                {text[game.descriptionKey as keyof typeof text] as string}
              </p>
              <Link
                href={game.route}
                className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] px-5 text-[14px] font-bold transition-colors"
                style={{ background: "#1E4ED8", color: "#fff" }}
              >
                <Play size={16} aria-hidden /> {text.play}
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
