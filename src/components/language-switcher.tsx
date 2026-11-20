"use client";

import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";

export default function LanguageSwitcher() {
  const { locale, setLocale } = useApp();
  const language = translations[locale].language;

  return (
    <div
      className="inline-flex items-center gap-0.5 rounded-full border p-0.5"
      style={{ borderColor: "var(--color-border)", background: "var(--color-surface-2)" }}
      role="group"
      aria-label={language.label}
    >
      {(["kk", "ru"] as const).map((value) => {
        const active = locale === value;
        return (
          <button
            key={value}
            type="button"
            onClick={() => setLocale(value)}
            aria-pressed={active}
            className="min-h-8 rounded-full px-2.5 text-[11px] font-bold transition-colors sm:px-3"
            style={{
              background: active ? "var(--color-accent)" : "transparent",
              color: active ? "var(--color-accent-fg)" : "var(--color-fg-muted)",
            }}
          >
            {value === "kk" ? "KZ" : "RU"}
          </button>
        );
      })}
    </div>
  );
}
