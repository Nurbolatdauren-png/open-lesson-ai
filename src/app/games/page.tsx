"use client";

import Link from "next/link";
import { ArrowUpRight, Gamepad2, Play, Sparkles } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";

const PREVIEW_LETTERS = [
  { letter: "с", color: "#1E4ED8" },
  { letter: "и", color: "#C0314F" },
  { letter: "ы", color: "#C0314F" },
  { letter: "р", color: "#1E4ED8" },
];

export default function GamesHubPage() {
  const { locale } = useApp();
  const text = translations[locale].games;

  return (
    <div className="mx-auto max-w-5xl">
      <header className="animate-slide-up">
        <p className="inline-flex items-center gap-2 rounded-full border border-[#E4E7E0] bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-[1.6px] text-[#244B36]">
          <Gamepad2 size={13} /> {text.nav}
        </p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-navy sm:text-4xl">{text.hubTitle}</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-500">{text.hubSubtitle}</p>
      </header>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        {/* Карточка: создать игру */}
        <Link
          href="/games/create"
          className="game-card game-hub-create animate-slide-up group flex min-h-[300px] flex-col p-7 [animation-delay:80ms] sm:p-8"
        >
          <div className="flex items-start justify-between">
            <span className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[#244B36] p-3 text-white shadow-lg shadow-[#244B36]/20 transition-transform duration-300 group-hover:scale-110">
              <Sparkles size={24} strokeWidth={1.9} />
            </span>
            <ArrowUpRight size={20} className="text-slate-300 transition-all group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-[#244B36]" />
          </div>
          <h2 className="mt-6 text-2xl font-extrabold tracking-tight text-navy">{text.createCardTitle}</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">{text.createCardBody}</p>

          {/* CSS-превью: конструктор слов */}
          <div className="mt-6 flex flex-1 items-end">
            <div className="flex w-full items-center gap-2 rounded-2xl border border-[#E4E7E0] bg-white/80 p-3.5">
              <span className="game-emoji text-3xl" aria-hidden>🐄</span>
              <span className="text-lg font-extrabold text-navy">сиыр</span>
              <span className="ml-auto flex gap-1.5" aria-hidden>
                {PREVIEW_LETTERS.map((l, i) => (
                  <span key={i} className="h-5 w-5 rounded-full transition-transform duration-300 group-hover:scale-110" style={{ background: l.color, transitionDelay: `${i * 60}ms` }} />
                ))}
              </span>
            </div>
          </div>

          <span className="mt-6 inline-flex w-fit items-center gap-2 rounded-xl bg-[#244B36] px-5 py-2.5 text-sm font-bold text-white transition group-hover:bg-[#1A3928]">
            {text.createCardCta}
          </span>
        </Link>

        {/* Карточка: готовые игры */}
        <Link
          href="/games/ready"
          className="game-card game-hub-ready animate-slide-up group flex min-h-[300px] flex-col p-7 [animation-delay:160ms] sm:p-8"
        >
          <div className="flex items-start justify-between">
            <span className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[#1E4ED8] p-3 text-white shadow-lg shadow-blue-600/20 transition-transform duration-300 group-hover:scale-110">
              <Play size={24} strokeWidth={1.9} />
            </span>
            <ArrowUpRight size={20} className="text-slate-300 transition-all group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-[#1E4ED8]" />
          </div>
          <h2 className="mt-6 text-2xl font-extrabold tracking-tight text-navy">{text.readyCardTitle}</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">{text.readyCardBody}</p>

          {/* CSS-превью: игровое поле */}
          <div className="mt-6 flex flex-1 items-end">
            <div className="flex w-full flex-col items-center gap-2 rounded-2xl border border-[#CBD8E8] bg-[#EAF1F8]/80 p-4">
              <span className="game-emoji text-4xl transition-transform duration-300 group-hover:scale-110" aria-hidden>🐄</span>
              <div className="flex gap-2" aria-hidden>
                {PREVIEW_LETTERS.map((l, i) => (
                  <span key={i} className="flex flex-col items-center gap-1">
                    <span className="text-sm font-extrabold text-navy">{l.letter}</span>
                    <span className="h-6 w-6 rounded-full transition-transform duration-300 group-hover:scale-110" style={{ background: l.color, transitionDelay: `${i * 60}ms` }} />
                  </span>
                ))}
              </div>
            </div>
          </div>

          <span className="mt-6 inline-flex w-fit items-center gap-2 rounded-xl bg-[#1E4ED8] px-5 py-2.5 text-sm font-bold text-white transition group-hover:bg-[#1a44bd]">
            {text.readyCardCta}
          </span>
        </Link>
      </div>
    </div>
  );
}
