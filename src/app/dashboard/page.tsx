"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CircleHelp,
  ClipboardCheck,
  Clock3,
  FileText,
  Gamepad2,
  GraduationCap,
  ImagePlus,
  ListChecks,
  MessageSquareText,
  Presentation,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { projectRoutes } from "@/lib/projects";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Skeleton, Ornament, Badge } from "@/components/ui/feedback";

export default function DashboardPage() {
  const { teacherName, hydrated, locale, projects } = useApp();
  const text = translations[locale];
  const d = text.dashboard;
  const router = useRouter();
  const [topic, setTopic] = useState("");

  function startWithTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = topic.trim();
    router.push(value ? `/planner?topic=${encodeURIComponent(value)}` : "/planner");
  }

  if (!hydrated) {
    return (
      <div className="mx-auto w-full max-w-[1320px] space-y-7" aria-busy="true">
        <span className="sr-only">{text.common.loading}</span>
        <Skeleton className="h-10 w-80 max-w-full" />
        <Skeleton className="h-14 w-full" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-44 lg:col-span-2" />
          <Skeleton className="h-44" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      </div>
    );
  }

  const recent = projects.slice(0, 3);

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-9">
      {/* Приветствие + основное действие */}
      <section>
        <p className="ui-eyebrow">{teacherName}</p>
        <h1 className="mt-1.5 text-[28px] font-extrabold tracking-tight sm:text-[34px]" style={{ color: "var(--color-fg)" }}>
          {d.greeting}
        </h1>
        <p className="mt-2 text-sm" style={{ color: "var(--color-fg-muted)" }}>{d.subtitle}</p>

        <form onSubmit={startWithTopic} className="mt-5 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            placeholder={d.topicPlaceholder}
            aria-label={d.topicPlaceholder}
            className="ui-input flex-1"
            style={{ minHeight: 52, fontSize: 15 }}
          />
          <Button type="submit" size="lg" icon={<Sparkles size={17} />}>{d.start}</Button>
        </form>
      </section>

      {/* Жоспарлау — часто используемые, крупнее */}
      <section>
        <h2 className="ui-section-title mb-3">{d.groupPlanning}</h2>
        <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <ToolCard
            href="/planner"
            icon={BookOpen}
            title={d.toolPlanner}
            body={d.toolPlannerBody}
            featured
          />
          <ToolCard
            href="/open-lesson"
            icon={GraduationCap}
            title={d.toolOpenLesson}
            body={d.toolOpenLessonBody}
          />
        </div>
      </section>

      {/* Материалдар */}
      <section>
        <h2 className="ui-section-title mb-3">{d.groupMaterials}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <SmallTool href="/presentation" icon={Presentation} title={d.toolPresentation} />
          <SmallTool href="/tasks" icon={ListChecks} title={d.toolTasks} />
          <SmallTool href="/quiz" icon={ClipboardCheck} title={d.toolQuiz} />
          <SmallTool href="/questions" icon={CircleHelp} title={d.toolQuestions} />
          <SmallTool href="/image-generator" icon={ImagePlus} title={d.toolImages} />
        </div>
      </section>

      {/* Ойындар + Чат */}
      <section className="grid gap-4 sm:grid-cols-2">
        <ToolCard href="/games" icon={Gamepad2} title={d.toolGames} body={d.toolGamesBody} tone="sun" />
        <ToolCard href="/ai-chat" icon={MessageSquareText} title={d.toolChat} body={d.toolChatBody} />
      </section>

      {/* Жалғастыру */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="ui-section-title">{d.continueTitle}</h2>
          {projects.length > 0 && (
            <Link href="/projects" className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold transition-colors hover:bg-[var(--color-surface-3)]" style={{ color: "var(--color-accent)" }}>
              {d.viewAll} <ArrowRight size={14} aria-hidden />
            </Link>
          )}
        </div>
        {recent.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {recent.map((project) => (
              <Link
                key={project.id}
                href={`${projectRoutes[project.type]}?edit=${encodeURIComponent(project.id)}`}
                className="ui-card ui-card--interactive block p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="ui-state__icon" style={{ width: 40, height: 40, borderRadius: 10 }}>
                    <FileText size={19} strokeWidth={1.9} />
                  </span>
                  <Badge tone="accent">{project.type}</Badge>
                </div>
                <h3 className="mt-3 line-clamp-2 text-[14px] font-bold leading-snug" style={{ color: "var(--color-fg)" }}>{project.title}</h3>
                <p className="mt-1 truncate text-xs" style={{ color: "var(--color-fg-muted)" }}>{project.subject}</p>
                <p className="mt-3 flex items-center gap-1.5 text-[11px]" style={{ color: "var(--color-fg-subtle)" }}>
                  <Clock3 size={12} aria-hidden />
                  {new Date(project.createdAt).toLocaleString(locale === "ru" ? "ru-RU" : "kk-KZ", { dateStyle: "medium", timeStyle: "short" })}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState
              icon={FileText}
              title={d.continueEmpty}
              body={d.continueEmptyHint}
              ornament
              action={<Link href="/planner"><Button size="sm">{d.toolPlanner}</Button></Link>}
            />
          </Card>
        )}
      </section>

      <div className="flex justify-center pb-2 pt-2">
        <Ornament className="ui-ornament" width={100} />
      </div>
    </div>
  );
}

function ToolCard({
  href,
  icon: Icon,
  title,
  body,
  featured = false,
  tone = "sky",
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  body: string;
  featured?: boolean;
  tone?: "sky" | "sun";
}) {
  const iconBg = tone === "sun" ? "var(--color-sun)" : "var(--color-accent-soft)";
  const iconFg = tone === "sun" ? "var(--color-ink)" : "var(--color-accent-soft-fg)";
  return (
    <Link
      href={href}
      className="ui-card ui-card--interactive group flex flex-col justify-between gap-4 p-5 sm:p-6"
      style={featured ? { minHeight: 190 } : { minHeight: 150 }}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className="flex flex-none items-center justify-center rounded-[14px]"
          style={{ width: featured ? 52 : 44, height: featured ? 52 : 44, background: iconBg, color: iconFg }}
        >
          <Icon size={featured ? 25 : 21} strokeWidth={1.9} aria-hidden />
        </span>
        <ArrowRight
          size={18}
          className="mt-1 opacity-0 transition-opacity group-hover:opacity-100"
          style={{ color: "var(--color-accent)" }}
          aria-hidden
        />
      </div>
      <div>
        <h3 className={featured ? "text-xl font-extrabold tracking-tight" : "text-[16px] font-bold tracking-tight"} style={{ color: "var(--color-fg)" }}>
          {title}
        </h3>
        <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: "var(--color-fg-muted)" }}>{body}</p>
      </div>
    </Link>
  );
}

function SmallTool({ href, icon: Icon, title }: { href: string; icon: LucideIcon; title: string }) {
  return (
    <Link
      href={href}
      className="ui-card ui-card--interactive flex min-h-[92px] flex-col items-start justify-between gap-2.5 p-4"
    >
      <Icon size={20} strokeWidth={1.9} style={{ color: "var(--color-accent)" }} aria-hidden />
      <span className="text-[13px] font-semibold leading-tight" style={{ color: "var(--color-fg)" }}>{title}</span>
    </Link>
  );
}
