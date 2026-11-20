"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { Card } from "@/components/ui/feedback";

interface GeneratorShellProps {
  icon: LucideIcon;
  title: string;
  description: string;
  form: ReactNode;
  result: ReactNode;
  /** Этапы长 генерации: 0 = структура, 1 = текст, 2 = сборка */
  stage?: number | null;
  stageLabels?: string[];
  backHref?: string;
}

/**
 * Двухпанельная раскладка генератора: слева форма, справа лист результата.
 * На мобильном — одна колонка, результат под формой.
 */
export default function GeneratorShell({
  icon: Icon,
  title,
  description,
  form,
  result,
  stage = null,
  stageLabels,
  backHref = "/dashboard",
}: GeneratorShellProps) {
  const { locale } = useApp();
  const text = translations[locale];

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <header className="mb-6">
        <Link
          href={backHref}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2 text-[13px] font-semibold transition-colors hover:bg-[var(--color-surface-3)]"
          style={{ color: "var(--color-fg-subtle)" }}
        >
          <ArrowLeft size={14} aria-hidden /> {text.common.back}
        </Link>
        <div className="mt-2 flex items-start gap-3.5">
          <span className="ui-state__icon mt-0.5" style={{ width: 46, height: 46, borderRadius: 13 }}>
            <Icon size={22} strokeWidth={1.9} aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-[24px] font-extrabold tracking-tight sm:text-[28px]" style={{ color: "var(--color-fg)" }}>{title}</h1>
            <p className="mt-1 max-w-2xl text-[14px] leading-6" style={{ color: "var(--color-fg-muted)" }}>{description}</p>
          </div>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(320px,0.85fr)_minmax(0,1.15fr)] xl:gap-6">
        <div className="lg:sticky lg:top-[84px]">{form}</div>
        <div className="min-w-0">
          {stage !== null && stageLabels && (
            <Card className="mb-4 p-4">
              <div className="space-y-2.5" role="status" aria-live="polite">
                {stageLabels.map((label, index) => (
                  <div key={label} className="ui-stage" data-active={index === stage} data-done={index < stage}>
                    {index < stage
                      ? <Check size={16} strokeWidth={3} aria-hidden />
                      : index === stage
                        ? <Loader2 size={16} className="animate-spin" aria-hidden />
                        : <span className="h-4 w-4 rounded-full border-2" style={{ borderColor: "var(--color-border-strong)" }} aria-hidden />}
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
          {result}
        </div>
      </div>
    </div>
  );
}
