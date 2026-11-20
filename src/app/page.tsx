"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ClipboardCheck,
  Gamepad2,
  GraduationCap,
  ImagePlus,
  ListChecks,
  MessageSquareText,
  Presentation,
  Sparkles,
} from "lucide-react";
import LanguageSwitcher from "@/components/language-switcher";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import Logo from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Card, Ornament, Badge } from "@/components/ui/feedback";

export default function LandingPage() {
  const { locale } = useApp();
  const text = translations[locale].landing;
  const dash = translations[locale].dashboard;
  const router = useRouter();
  const [topic, setTopic] = useState("");

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = topic.trim();
    router.push(value ? `/register?next=${encodeURIComponent(`/planner?topic=${value}`)}` : "/register");
  }

  return (
    <main className="min-h-dvh" style={{ background: "var(--color-bg)", color: "var(--color-fg)" }}>
      {/* Навигация */}
      <header className="landing-nav">
        <div className="mx-auto flex w-full max-w-[1320px] items-center justify-between gap-4 px-4 py-3 sm:px-8 lg:px-12">
          <Link href="/" aria-label={translations[locale].brand.name}><Logo size={32} /></Link>
          <nav className="hidden items-center gap-1 lg:flex">
            {[
              { href: "#features", label: text.nav.features },
              { href: "#how", label: text.nav.how },
              { href: "#audience", label: text.nav.audience },
              { href: "#faq", label: "FAQ" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="inline-flex min-h-10 items-center rounded-[10px] px-3 text-sm font-semibold transition-colors hover:bg-[var(--color-surface-3)]"
                style={{ color: "var(--color-fg-muted)" }}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Link href="/login" className="hidden sm:block">
              <Button variant="ghost" size="sm">{text.nav.login}</Button>
            </Link>
            <Link href="/register"><Button size="sm">{text.nav.register}</Button></Link>
          </div>
        </div>
      </header>

      {/* Hero: реальный результат работы */}
      <section className="mx-auto grid w-full max-w-[1320px] items-center gap-10 px-4 pb-16 pt-10 sm:px-8 sm:pb-20 sm:pt-14 lg:grid-cols-[1fr_1.05fr] lg:gap-14 lg:px-12 lg:pb-24 lg:pt-16">
        <div>
          <Badge tone="accent">{text.badge}</Badge>
          <h1 className="mt-5 text-[34px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[44px] lg:text-[52px]">
            {text.title}
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-7 sm:text-base" style={{ color: "var(--color-fg-muted)" }}>
            {text.description}
          </p>

          <form onSubmit={start} className="mt-7 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              placeholder={dash.topicPlaceholder}
              aria-label={dash.topicPlaceholder}
              className="ui-input flex-1"
              style={{ minHeight: 52, fontSize: 15 }}
            />
            <Button type="submit" size="lg" icon={<Sparkles size={17} />}>{text.start}</Button>
          </form>

          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2.5">
            {text.proof.map((item) => (
              <li key={item} className="inline-flex items-center gap-2 text-[13px] font-medium" style={{ color: "var(--color-fg-muted)" }}>
                <Check size={15} style={{ color: "var(--color-success)" }} aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Превью реальных результатов: ҚМЖ + слайд */}
        <div className="relative">
          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--color-border)" }}>
              <span className="inline-flex items-center gap-2 text-[13px] font-bold">
                <BookOpen size={16} style={{ color: "var(--color-accent)" }} aria-hidden />
                {dash.toolPlanner}
              </span>
              <Badge tone="neutral">A4</Badge>
            </div>
            <div className="mt-3 rounded-[10px] border p-3.5" style={{ borderColor: "#DDE7EF", background: "#fff", color: "#0F2236" }}>
              <p className="text-center text-[11px] font-bold uppercase tracking-wide" style={{ color: "#0F628F" }}>
                {locale === "ru" ? "Краткосрочный план" : "Қысқа мерзімді жоспар"}
              </p>
              <p className="mt-1 text-center text-[12px] font-semibold">
                {topic.trim() || (locale === "ru" ? "Тема урока" : "Сабақ тақырыбы")}
              </p>
              <table className="mt-3 w-full border-collapse text-[9px] leading-snug">
                <thead>
                  <tr>
                    {(locale === "ru"
                      ? ["Этап", "Действия учителя", "Действия ученика"]
                      : ["Кезең", "Мұғалім әрекеті", "Оқушы әрекеті"]
                    ).map((head) => (
                      <th key={head} className="border p-1.5 text-left font-bold" style={{ borderColor: "#DDE7EF", background: "#E3F1FA", color: "#0F2236" }}>{head}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(locale === "ru"
                    ? [["Начало", "Организует, ставит цель", "Формулирует ожидания"], ["Середина", "Объясняет, даёт задание", "Работает в парах"], ["Конец", "Проводит рефлексию", "Оценивает результат"]]
                    : [["Басы", "Ұйымдастырады, мақсат қояды", "Күтілетін нәтижені айтады"], ["Ортасы", "Түсіндіреді, тапсырма береді", "Жұпта жұмыс істейді"], ["Соңы", "Рефлексия жүргізеді", "Нәтижені бағалайды"]]
                  ).map((row) => (
                    <tr key={row[0]}>
                      {row.map((cell, i) => (
                        <td key={i} className="border p-1.5 align-top" style={{ borderColor: "#DDE7EF", fontWeight: i === 0 ? 600 : 400 }}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="mt-3 p-4 sm:ml-10 sm:-mt-6 sm:relative sm:z-[1]">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-[13px] font-bold">
                <Presentation size={16} style={{ color: "var(--color-accent)" }} aria-hidden />
                {dash.toolPresentation}
              </span>
              <Badge tone="neutral">16:9</Badge>
            </div>
            <div className="mt-3 aspect-video rounded-[10px] border p-4" style={{ borderColor: "#DDE7EF", background: "#fff", color: "#0F2236" }}>
              <p className="text-[13px] font-extrabold leading-tight">
                {topic.trim() || (locale === "ru" ? "Тема урока" : "Сабақ тақырыбы")}
              </p>
              <div className="mt-2.5 space-y-1.5">
                <div className="h-1.5 w-4/5 rounded-full" style={{ background: "#DDE7EF" }} />
                <div className="h-1.5 w-3/5 rounded-full" style={{ background: "#DDE7EF" }} />
                <div className="h-1.5 w-2/3 rounded-full" style={{ background: "#E3F1FA" }} />
              </div>
              <div className="mt-3 flex items-center gap-1.5">
                <span className="h-1.5 w-6 rounded-full" style={{ background: "#F5B83D" }} />
                <span className="text-[9px] font-semibold" style={{ color: "#4A6076" }}>1 / 8</span>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* Возможности */}
      <section id="features" className="scroll-mt-20 border-y py-16 sm:py-20" style={{ borderColor: "var(--color-border)", background: "var(--color-surface)" }}>
        <div className="mx-auto max-w-[1320px] px-4 sm:px-8 lg:px-12">
          <p className="ui-eyebrow">{text.nav.features}</p>
          <h2 className="mt-2.5 text-[26px] font-extrabold tracking-tight sm:text-[32px]">{text.featuresTitle}</h2>
          <p className="mt-3 max-w-2xl text-[15px] leading-7" style={{ color: "var(--color-fg-muted)" }}>{text.featuresLead}</p>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {text.features.map((feature, index) => {
              const Icon = [BookOpen, GraduationCap, MessageSquareText][index];
              const href = ["/planner", "/open-lesson", "/ai-chat"][index];
              return (
                <Link key={feature.title} href={href} className="ui-card ui-card--interactive flex flex-col p-5">
                  <span className="ui-state__icon" style={{ width: 44, height: 44, borderRadius: 12 }}>
                    <Icon size={21} strokeWidth={1.9} aria-hidden />
                  </span>
                  <h3 className="mt-4 text-[17px] font-bold tracking-tight">{feature.title}</h3>
                  <p className="mt-2 flex-1 text-[14px] leading-6" style={{ color: "var(--color-fg-muted)" }}>{feature.body}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold" style={{ color: "var(--color-accent)" }}>
                    {feature.cta} <ArrowRight size={14} aria-hidden />
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Остальные инструменты — компактной лентой */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { href: "/presentation", icon: Presentation, label: dash.toolPresentation },
              { href: "/tasks", icon: ListChecks, label: dash.toolTasks },
              { href: "/quiz", icon: ClipboardCheck, label: dash.toolQuiz },
              { href: "/image-generator", icon: ImagePlus, label: dash.toolImages },
              { href: "/games", icon: Gamepad2, label: dash.toolGames },
            ].map((tool) => (
              <Link key={tool.href} href={tool.href} className="ui-card ui-card--interactive flex items-center gap-2.5 p-3.5">
                <tool.icon size={18} style={{ color: "var(--color-accent)" }} aria-hidden />
                <span className="text-[13px] font-semibold">{tool.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Как работает */}
      <section id="how" className="scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-8 lg:px-12">
          <p className="ui-eyebrow">{text.nav.how}</p>
          <h2 className="mt-2.5 text-[26px] font-extrabold tracking-tight sm:text-[32px]">{text.howTitle}</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {text.steps.map((step) => (
              <li key={step.title} className="ui-card p-5">
                <h3 className="text-[16px] font-bold tracking-tight">{step.title}</h3>
                <p className="mt-2.5 text-[14px] leading-6" style={{ color: "var(--color-fg-muted)" }}>{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* О проекте + аудитория */}
      <section id="audience" className="scroll-mt-20 border-y py-16 sm:py-20" style={{ borderColor: "var(--color-border)", background: "var(--color-surface)" }}>
        <div className="mx-auto grid max-w-[1320px] gap-10 px-4 sm:px-8 lg:grid-cols-2 lg:px-12">
          <div>
            <p className="ui-eyebrow">{text.nav.about}</p>
            <h2 className="mt-2.5 text-[26px] font-extrabold tracking-tight sm:text-[32px]">{text.aboutTitle}</h2>
            <p className="mt-4 text-[15px] leading-7" style={{ color: "var(--color-fg-muted)" }}>{text.aboutBody}</p>
          </div>
          <div>
            <p className="ui-eyebrow">{text.nav.audience}</p>
            <h2 className="mt-2.5 text-[26px] font-extrabold tracking-tight sm:text-[32px]">{text.audienceTitle}</h2>
            <ul className="mt-5 space-y-2.5">
              {text.audience.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[14px] leading-6" style={{ color: "var(--color-fg-muted)" }}>
                  <Check size={17} className="mt-0.5 shrink-0" style={{ color: "var(--color-success)" }} aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-[860px] px-4 sm:px-8">
          <p className="ui-eyebrow">FAQ</p>
          <h2 className="mt-2.5 text-[26px] font-extrabold tracking-tight sm:text-[32px]">{text.faqTitle}</h2>
          <div className="mt-7 space-y-2.5">
            {text.faq.map((item) => (
              <details key={item.question} className="ui-card group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-bold marker:content-none">
                  {item.question}
                  <ChevronDown size={18} className="shrink-0 transition-transform group-open:rotate-180" style={{ color: "var(--color-fg-subtle)" }} aria-hidden />
                </summary>
                <p className="mt-3 text-[14px] leading-6" style={{ color: "var(--color-fg-muted)" }}>{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Поддержка */}
      <section className="mx-auto max-w-[1320px] px-4 pb-16 sm:px-8 lg:px-12">
        <div className="ui-panel flex flex-col justify-between gap-6 p-6 sm:p-9 lg:flex-row lg:items-center" style={{ background: "var(--color-ink)", borderColor: "var(--color-ink)" }}>
          <div>
            <p className="ui-eyebrow" style={{ color: "rgb(255 255 255 / 0.55)" }}>{text.nav.support}</p>
            <h2 className="mt-2 text-[22px] font-extrabold tracking-tight text-white sm:text-[28px]">{text.supportTitle}</h2>
            <p className="mt-2.5 max-w-2xl text-[14px] leading-6" style={{ color: "rgb(255 255 255 / 0.72)" }}>{text.supportBody}</p>
          </div>
          <Link href="/support-project" className="shrink-0">
            <Button variant="secondary" size="lg" iconRight={<ArrowRight size={16} />}>{text.nav.support}</Button>
          </Link>
        </div>
      </section>

      {/* Футер */}
      <footer className="border-t py-7" style={{ borderColor: "var(--color-border)", background: "var(--color-surface)" }}>
        <div className="mx-auto flex max-w-[1320px] flex-col items-center gap-4 px-4 sm:flex-row sm:justify-between sm:px-8 lg:px-12">
          <Logo size={26} />
          <p className="text-center text-xs" style={{ color: "var(--color-fg-subtle)" }}>{text.footer}</p>
          <div className="flex gap-1">
            <Link href="/login"><Button variant="ghost" size="sm">{text.nav.login}</Button></Link>
            <Link href="/register"><Button variant="ghost" size="sm">{text.nav.register}</Button></Link>
          </div>
        </div>
        <div className="mt-5 flex justify-center"><Ornament className="ui-ornament" width={90} /></div>
      </footer>
    </main>
  );
}
