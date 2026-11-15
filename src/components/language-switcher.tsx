"use client";

import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";

export default function LanguageSwitcher() {
  const { locale, setLocale } = useApp();
  const language = translations[locale].language;

  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1" aria-label={language.label}>
      <button
        type="button"
        onClick={() => setLocale("kk")}
        aria-pressed={locale === "kk"}
        className={`rounded-full px-3 py-1.5 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244B36] ${locale === "kk" ? "bg-[#244B36] text-white" : "text-slate-600 hover:bg-slate-100"}`}
      >
        KZ
      </button>
      <button
        type="button"
        onClick={() => setLocale("ru")}
        aria-pressed={locale === "ru"}
        className={`rounded-full px-3 py-1.5 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244B36] ${locale === "ru" ? "bg-[#244B36] text-white" : "text-slate-600 hover:bg-slate-100"}`}
      >
        RU
      </button>
    </div>
  );
}
