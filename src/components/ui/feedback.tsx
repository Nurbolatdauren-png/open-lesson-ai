"use client";

import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, type LucideIcon } from "lucide-react";

function join(...parts: (string | false | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export function Card({ className, children, interactive = false, ...rest }: {
  className?: string;
  children: ReactNode;
  interactive?: boolean;
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={join("ui-card", interactive && "ui-card--interactive", className)} {...rest}>
      {children}
    </div>
  );
}

export function Panel({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return <div className={join("ui-panel", className)} {...rest}>{children}</div>;
}

export type BadgeTone = "accent" | "sun" | "success" | "warning" | "danger" | "neutral";

export function Badge({ tone = "neutral", children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return <span className={join("ui-badge", `ui-badge--${tone}`, className)}>{children}</span>;
}

export function Chip({ active, children, className, ...rest }: {
  active?: boolean;
  children: ReactNode;
  className?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-pressed={active} className={join("ui-chip", className)} {...rest}>
      {children}
    </button>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={join("skeleton rounded-[10px]", className)} aria-hidden />;
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  ornament = false,
}: {
  icon: LucideIcon;
  title: string;
  body?: string;
  action?: ReactNode;
  ornament?: boolean;
}) {
  return (
    <div className="ui-state">
      {ornament ? <Ornament className="ui-ornament" /> : (
        <span className="ui-state__icon"><Icon size={26} strokeWidth={1.8} /></span>
      )}
      <h3 className="ui-state__title">{title}</h3>
      {body && <p className="ui-state__body">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="ui-state">
      <span className="ui-state__icon" style={{ background: "var(--color-danger-soft)", color: "var(--color-danger)" }}>
        <AlertCircle size={26} strokeWidth={1.8} />
      </span>
      <h3 className="ui-state__title">{title}</h3>
      {body && <p className="ui-state__body">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export type ToastTone = "success" | "error" | "info";

export function Toast({ tone = "info", children }: { tone?: ToastTone; children: ReactNode }) {
  const Icon = tone === "success" ? CheckCircle2 : tone === "error" ? AlertCircle : Info;
  const color = tone === "success" ? "var(--color-success)" : tone === "error" ? "var(--color-danger)" : "var(--color-accent)";
  return (
    <div className={join("ui-toast", `ui-toast--${tone}`)} role="status" aria-live="polite">
      <Icon size={18} style={{ color, flex: "none", marginTop: 1 }} aria-hidden />
      <span>{children}</span>
    </div>
  );
}

export function Progress({ value, max = 100, label }: { value: number; max?: number; label?: string }) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      className="ui-progress"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={label}
    >
      <div className="ui-progress__bar" style={{ width: `${percent}%` }} />
    </div>
  );
}

/**
 * Ненавязчивый геометрический орнамент в духе қошқар мүйіз.
 * Используется только в empty-state, auth и OG.
 */
export function Ornament({ className, width = 120 }: { className?: string; width?: number }) {
  return (
    <svg
      className={className}
      width={width}
      height={width * 0.4}
      viewBox="0 0 120 48"
      fill="none"
      aria-hidden
      focusable="false"
    >
      <path
        d="M60 44V22M60 22c0-9-7-16-16-16s-16 7-16 16 7 14 14 14 12-5 12-11-4-9-9-9-8 3-8 7 3 6 6 6"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M60 22c0-9 7-16 16-16s16 7 16 16-7 14-14 14-12-5-12-11 4-9 9-9 8 3 8 7-3 6-6 6"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
