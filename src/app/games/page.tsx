"use client";

import Link from "next/link";
import { ArrowRight, Gamepad2, Play, Sparkles } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { Card, Badge } from "@/components/ui/feedback";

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
      <header>
        <Badge tone="accent"><Gamepad2 size={12} aria-hidden /> {text.nav}</Badge>
        <h1 className="mt-3 text-[28px] font-extrabold tracking-tight sm:text-[34px]" style={{ color: "var(--color-fg)" }}>
          {text.hubTitle}
        </h1>
        <p className="mt-2 max-w-xl text-[14px] leading-6" style={{ color: "var(--color-fg-muted)" }}>{text.hubSubtitle}</p>
      </header>

      <div className="mt-7 grid gap-4 lg:grid-cols-2">
        {/* Создать игру */}
        <Link href="/games/create" className="ui-card ui-card--interactive group flex flex-col p-6 sm:p-7">
          <div className="flex items-start justify-between">
            <span className="flex h-12 w-12 items-center justify-center rounded-[14px]" style={{ background: "var(--color-accent)", color: "var(--color-accent-fg)" }}>
              <Sparkles size={23} strokeWidth={1.9} aria-hidden />
            </span>
            <ArrowRight size={18} className="opacity-0 transition-opacity group-hover:opacity-100" style={{ color: "var(--color-accent)" }} aria-hidden />
          </div>
          <h2 className="mt-5 text-[20px] font-extrabold tracking-tight" style={{ color: "var(--color-fg)" }}>{text.createCardTitle}</h2>
          <p className="mt-2 max-w-sm text-[13px] leading-6" style={{ color: "var(--color-fg-muted)" }}>{text.createCardBody}</p>

          <div className="mt-5 flex flex-1 items-end">
            <div className="flex w-full items-center gap-2.5 rounded-[12px] border p-3.5" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-2)" }}>
              <span className="game-emoji text-3xl" aria-hidden>🐄</span>
              <span className="text-[17px] font-extrabold" style={{ color: "var(--color-fg)" }}>сиыр</span>
              <span className="ml-auto flex gap-1.5" aria-hidden>
                {PREVIEW_LETTERS.map((item, index) => (
                  <span key={index} className="h-5 w-5 rounded-full" style={{ background: item.color }} />
                ))}
              </span>
            </div>
          </div>

          <span className="mt-5 inline-flex min-h-11 w-fit items-center gap-2 rounded-[10px] px-5 text-[14px] font-bold" style={{ background: "var(--color-accent)", color: "var(--color-accent-fg)" }}>
            {text.createCardCta}
          </span>
        </Link>

        {/* Готовые игры */}
        <Link href="/games/ready" className="ui-card ui-card--interactive group flex flex-col p-6 sm:p-7">
          <div className="flex items-start justify-between">
            <span className="flex h-12 w-12 items-center justify-center rounded-[14px]" style={{ background: "#1E4ED8", color: "#fff" }}>
              <Play size={23} strokeWidth={1.9} aria-hidden />
            </span>
            <ArrowRight size={18} className="opacity-0 transition-opacity group-hover:opacity-100" style={{ color: "#1E4ED8" }} aria-hidden />
          </div>
          <h2 className="mt-5 text-[20px] font-extrabold tracking-tight" style={{ color: "var(--color-fg)" }}>{text.readyCardTitle}</h2>
          <p className="mt-2 max-w-sm text-[13px] leading-6" style={{ color: "var(--color-fg-muted)" }}>{text.readyCardBody}</p>

          <div className="mt-5 flex flex-1 items-end">
            <div className="game-field flex w-full flex-col items-center gap-2.5 p-4" style={{ borderRadius: 12, boxShadow: "none" }}>
              <span className="game-emoji text-4xl" aria-hidden>🐄</span>
              <div className="flex gap-2.5" aria-hidden>
                {PREVIEW_LETTERS.map((item, index) => (
                  <span key={index} className="flex flex-col items-center gap-1">
                    <span className="text-[13px] font-extrabold" style={{ color: "#0F2236" }}>{item.letter}</span>
                    <span className="h-6 w-6 rounded-full" style={{ background: item.color }} />
                  </span>
                ))}
              </div>
            </div>
          </div>

          <span className="mt-5 inline-flex min-h-11 w-fit items-center gap-2 rounded-[10px] px-5 text-[14px] font-bold" style={{ background: "#1E4ED8", color: "#fff" }}>
            {text.readyCardCta}
          </span>
        </Link>
      </div>

      <Card className="mt-4 p-5">
        <p className="text-[13px] leading-6" style={{ color: "var(--color-fg-muted)" }}>
          {translations[locale].games.loginToSaveHint}
        </p>
      </Card>
    </div>
  );
}
