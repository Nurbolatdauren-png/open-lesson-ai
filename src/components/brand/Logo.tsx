import { BRAND_NAME } from "@/config/brand";

export type LogoVariant = "full" | "mark";
export type LogoTone = "auto" | "light" | "dark" | "mono";

interface LogoProps {
  variant?: LogoVariant;
  tone?: LogoTone;
  /** Размер знака в px. На 16px капля убирается автоматически. */
  size?: number;
  className?: string;
  /** Скрыть надпись для скринридеров, если рядом уже есть текст. */
  hideWordmark?: boolean;
}

/**
 * Знак UstazLab: скруглённый квадрат с единственным градиентом Sky,
 * внутри белая U, чашу которой формирует раскрытая книга,
 * над ней золотая капля Sun. Без мозга, искр и роботов.
 */
export function LogoMark({ size = 32, className, idPrefix = "ul" }: { size?: number; className?: string; idPrefix?: string }) {
  const gradientId = `${idPrefix}-sky`;
  const showDrop = size >= 24;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2E96D4" />
          <stop offset="1" stopColor="#0F628F" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="12" fill={`url(#${gradientId})`} />
      {/* Стойки буквы U */}
      <path
        d="M15 15v13c0 5.2 4.1 9 9 9s9-3.8 9-9V15"
        stroke="#FFFFFF"
        strokeWidth="3.6"
        strokeLinecap="round"
        fill="none"
      />
      {/* Раскрытая книга как чаша U */}
      <path
        d="M13.5 28.5c3.6-1.6 7.1-1.6 10.5 0 3.4-1.6 6.9-1.6 10.5 0v6.2c-3.6-1.6-7.1-1.6-10.5 0-3.4-1.6-6.9-1.6-10.5 0z"
        fill="#FFFFFF"
      />
      <path d="M24 28.5v6.2" stroke="#0F628F" strokeWidth="1.4" strokeLinecap="round" />
      {/* Золотая капля Sun */}
      {showDrop && (
        <path
          d="M24 8.5c2.4 2.9 3.6 4.9 3.6 6.5a3.6 3.6 0 0 1-7.2 0c0-1.6 1.2-3.6 3.6-6.5z"
          fill="#F5B83D"
        />
      )}
    </svg>
  );
}

/**
 * Логотип UstazLab. «Ustaz» и «Lab» различаются начертанием, не цветом.
 * tone="auto" — наследует цвет текста (работает в обеих темах).
 */
export default function Logo({
  variant = "full",
  tone = "auto",
  size = 32,
  className,
  hideWordmark = false,
}: LogoProps) {
  const wordColor =
    tone === "light" ? "#FFFFFF"
      : tone === "dark" ? "#0F2236"
        : tone === "mono" ? "currentColor"
          : "currentColor";

  if (variant === "mark") {
    return <LogoMark size={size} className={className} />;
  }

  const fontSize = Math.max(13, Math.round(size * 0.56));

  return (
    <span className={`inline-flex items-center gap-2.5 ${className || ""}`}>
      <LogoMark size={size} />
      {!hideWordmark && (
        <span
          className="leading-none tracking-tight"
          style={{ fontSize, color: wordColor }}
        >
          <span className="font-extrabold">Ustaz</span>
          <span className="font-medium">Lab</span>
        </span>
      )}
      <span className="sr-only">{BRAND_NAME}</span>
    </span>
  );
}
