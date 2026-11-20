"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";

const EMOJI_OPTIONS = [
  "🐄", "🐱", "🐶", "🐑", "🐴", "🐫", "🐻", "🐰", "🐘", "🦁",
  "🐟", "🐦", "🐔", "🐺", "🦊", "🐐", "🦋", "🐝", "🐢", "🐸",
  "🍎", "🍐", "🍈", "🍉", "🍇", "🍋", "🥒", "🥕", "🍌", "🍓",
  "🍞", "🥛", "🥚", "🧀", "🍯", "🍬", "🍵", "🥣", "🍲", "🥟",
  "🏠", "🏫", "📖", "✏️", "⚽", "🎒", "📏", "✂️", "🎨", "🔔",
  "☀️", "🌙", "⭐", "🌸", "🌳", "💧", "🔥", "❄️", "🌧️", "🌈",
  "✈️", "🚆", "🚗", "🚌", "🚲", "🚢", "🚁", "🚜", "🚀", "⛵",
  "👩", "👨", "👵", "👴", "🧒", "👕", "👗", "👟", "🧤", "🎩",
  "🪑", "🛏️", "🚪", "🪟", "🕐", "💡", "🍽️", "🥄", "🔑", "🧸",
];

interface EmojiPickerProps {
  value: string;
  onChange: (emoji: string) => void;
}

export default function EmojiPicker({ value, onChange }: EmojiPickerProps) {
  const { locale } = useApp();
  const text = translations[locale].games;
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-xl transition hover:border-[#78866A]"
        aria-label={text.emojiPicker}
        aria-expanded={open}
      >
        <span className="game-emoji">{value || "❓"}</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden />
          <div className="app-dropdown absolute left-0 top-12 z-40 grid max-h-56 w-64 grid-cols-8 gap-0.5 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
            {EMOJI_OPTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => { onChange(emoji); setOpen(false); }}
                className={`relative flex h-7 w-7 items-center justify-center rounded-lg text-base transition hover:bg-slate-100 ${value === emoji ? "bg-[#EDF1E9]" : ""}`}
                aria-label={emoji}
              >
                <span className="game-emoji">{emoji}</span>
                {value === emoji && <Check size={9} className="absolute bottom-0 right-0 text-[#244B36]" strokeWidth={4} />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
