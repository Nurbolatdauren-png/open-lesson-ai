"use client";

import Link from "next/link";
import { ArrowLeft, Gamepad2, Play } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { GAME_REGISTRY } from "@/lib/games/registry";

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
      <header className="animate-slide-up">
        <Link href="/games" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 transition hover:text-navy">
          <ArrowLeft size={14} /> {text.backToGames}
        </Link>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-navy sm:text-4xl">{text.readyTitle}</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-500">{text.readySubtitle}</p>
      </header>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {GAME_REGISTRY.map((game) => (
          <article key={game.id} className="game-card animate-slide-up flex flex-col [animation-delay:80ms]">
            {/* Превью игры */}
            <div className="flex flex-col items-center gap-3 border-b border-[#CBD8E8]/60 bg-[#EAF1F8] p-6">
              <span className="game-emoji text-6xl" aria-hidden>🐄</span>
              <p className="text-2xl font-black tracking-wide text-navy">сиыр</p>
              <div className="flex gap-2.5" aria-hidden>
                {PREVIEW.map((l, i) => (
                  <span key={i} className="flex flex-col items-center gap-1">
                    <span className="text-base font-extrabold text-navy">{l.letter}</span>
                    <span className="h-8 w-8 rounded-full shadow-sm" style={{ background: l.color }} />
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-1 flex-col p-6">
              <div className="flex items-center gap-2">
                <Gamepad2 size={15} className="text-[#244B36]" />
                <span className="text-[11px] font-bold uppercase tracking-[1.4px] text-slate-400">
                  {game.grades[0]}–{game.grades[game.grades.length - 1]} {text.classLabel}
                </span>
              </div>
              <h2 className="mt-2 text-lg font-extrabold leading-snug text-navy">
                {text[game.titleKey as keyof typeof text] as string}
              </h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-500">
                {text[game.descriptionKey as keyof typeof text] as string}
              </p>
              <Link
                href={game.route}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E4ED8] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/15 transition hover:bg-[#1a44bd]"
              >
                <Play size={16} /> {text.play}
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
