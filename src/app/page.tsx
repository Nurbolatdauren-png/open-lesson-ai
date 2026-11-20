"use client";

import Link from "next/link";
import Image from "next/image";
import {
  ArrowDown,
  ArrowRight,
  BookOpenCheck,
  Check,
  FileText,
  GraduationCap,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import LanguageSwitcher from "@/components/language-switcher";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { brand } from "@/config/brand";

export default function LandingPage() {
  const { locale } = useApp();
  const text = translations[locale].landing;

  return (
    <main className="min-h-screen overflow-hidden bg-[#F7F8F5] text-[#202923]">
      <header className="landing-nav z-50 mx-auto flex w-full max-w-[1320px] items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-12">
        <Link href="/" className="flex items-center gap-3" aria-label={brand.name}>
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#244B36] text-white shadow-lg shadow-[#244B36]/15">
            <GraduationCap size={24} />
          </span>
          <span>
            <span className="block text-sm font-black tracking-tight">{brand.name}</span>
            <span className="block text-[10px] font-semibold uppercase tracking-[1.7px] text-slate-400">Learning workspace</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-6 lg:flex">
          <a href="#features" className="text-sm font-semibold text-slate-600 transition hover:text-[#244B36]">{text.nav.features}</a>
          <a href="#about" className="text-sm font-semibold text-slate-600 transition hover:text-[#244B36]">{text.nav.about}</a>
          <a href="#how" className="text-sm font-semibold text-slate-600 transition hover:text-[#244B36]">{text.nav.how}</a>
          <a href="#audience" className="text-sm font-semibold text-slate-600 transition hover:text-[#244B36]">{text.nav.audience}</a>
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher />
          <Link href="/login" className="hidden rounded-xl px-3 py-2 text-sm font-bold text-slate-700 transition hover:bg-white sm:inline-flex">{text.nav.login}</Link>
          <Link href="/register" className="rounded-xl bg-[#244B36] px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-[#244B36]/15 transition hover:-translate-y-0.5 hover:bg-[#193a29] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244B36] sm:px-5 sm:text-sm">{text.nav.register}</Link>
        </div>
      </header>

      <section className="landing-hero relative mx-auto grid w-full max-w-[1320px] items-center gap-12 px-5 pb-20 pt-10 sm:px-8 sm:pb-28 sm:pt-16 lg:grid-cols-[1.04fr_0.96fr] lg:px-12 lg:pb-32 lg:pt-20">
        <div className="pointer-events-none absolute -left-48 top-0 h-[470px] w-[470px] rounded-full bg-[#DCE9DF]/70 blur-3xl" />
        <div className="relative z-[1]">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#dce7dc] bg-white/80 px-3.5 py-2 text-xs font-bold text-[#244B36] shadow-sm">
            <Sparkles size={14} /> {text.badge}
          </div>
          <h1 className="max-w-3xl text-4xl font-black leading-[1.08] tracking-[-0.045em] sm:text-5xl lg:text-[62px]">{text.title}</h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">{text.description}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/register" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#244B36] px-5 text-sm font-bold text-white shadow-xl shadow-[#244B36]/15 transition hover:-translate-y-0.5 hover:bg-[#193a29] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244B36]">
              {text.start}<ArrowRight size={17} />
            </Link>
            <a href="#features" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:border-[#b8cdbb] hover:bg-[#f5f8f4]">
              {text.explore}<ArrowDown size={16} />
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-3">
            {text.proof.map((item) => <li key={item} className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#e6efe7] text-[#244B36]"><Check size={12} /></span>{item}</li>)}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-[610px] lg:ml-auto">
          <div className="absolute -right-5 -top-5 h-24 w-24 rounded-full border border-[#dce7dc] sm:-right-8 sm:-top-8 sm:h-32 sm:w-32" />
          <figure className="relative aspect-[5/4] overflow-hidden rounded-[28px] border-[6px] border-white bg-[#dce7dc] shadow-[0_35px_90px_rgba(27,58,39,0.18)] sm:rounded-[34px] sm:border-[9px]">
            <Image
              src="/images/ai-generated/open-lesson-hero.webp"
              alt={locale === "ru" ? "Учительница готовит план урока в OPEN LESSON AI" : "Мұғалім OPEN LESSON AI платформасында сабақ жоспарын дайындап жатыр"}
              width={1376}
              height={768}
              sizes="(max-width: 1024px) 100vw, 48vw"
              priority
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#17281c]/75 via-transparent to-[#17281c]/10" />
            <div className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/90 px-3 py-2 text-[11px] font-bold text-[#244B36] shadow-lg sm:left-6 sm:top-6 sm:px-4 sm:text-xs">
              <span className="h-2 w-2 rounded-full bg-[#6b8c5a]" />
              {locale === "ru" ? "Рабочее пространство учителя" : "Мұғалімнің жұмыс кеңістігі"}
            </div>
            <figcaption className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/40 bg-white/95 p-4 shadow-xl backdrop-blur sm:inset-x-6 sm:bottom-6 sm:p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eaf1e9] text-[#244B36]"><BookOpenCheck size={20} /></span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#78866A]">{locale === "ru" ? "Подготовка к уроку" : "Сабаққа дайындық"}</p>
                  <p className="mt-1 truncate text-sm font-extrabold text-[#202923] sm:text-base">{text.previewTitle}</p>
                </div>
                <span className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#244B36] text-white"><Sparkles size={17} /></span>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <span className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-500"><MessageCircle size={14} />{text.previewAssistant}</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#244B36]">{locale === "ru" ? "Создайте свой план" : "Жоспар құру"} <ArrowRight size={13} /></span>
              </div>
            </figcaption>
          </figure>
        </div>
      </section>

      <section id="features" className="scroll-mt-8 border-y border-[#e9ede7] bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
          <div className="max-w-2xl"><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#78866A]">{text.nav.features}</p><h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{text.featuresTitle}</h2><p className="mt-4 text-sm leading-7 text-slate-500 sm:text-base">{text.featuresLead}</p></div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {text.features.map((feature, index) => {
              const Icon = [FileText, BookOpenCheck, GraduationCap][index];
              const image = [
                "/images/ai-generated/qmg-workspace.webp",
                "/images/ai-generated/open-classroom.webp",
                "/images/ai-generated/ai-teacher.webp",
              ][index];
              const imageAlt = [
                locale === "ru" ? "Рабочее место для составления КСП" : "ҚМЖ жоспарлау жұмыс кеңістігі",
                locale === "ru" ? "Проведение открытого урока в современном классе" : "Заманауи сыныпта ашық сабақ өткізу",
                locale === "ru" ? "Учительница и AI-технологии" : "Мұғалім және AI көмекші",
              ][index];
              const href = ["/planner", "/open-lesson", "/ai-chat"][index];
              return <article key={feature.title} className="landing-feature group rounded-2xl border border-[#e8ece6] bg-[#FBFCFA] p-4 transition hover:-translate-y-1 hover:border-[#cbd9cc] hover:shadow-xl hover:shadow-[#244B36]/10 sm:p-5">
                <div className="relative mb-5 flex aspect-[16/9] items-center justify-center overflow-hidden rounded-xl bg-[#eaf1e9]">
                  {image
                    ? <Image src={image} alt={imageAlt} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover transition duration-500 group-hover:scale-105" />
                    : <div className="flex h-full w-full items-center justify-center gap-3 bg-[radial-gradient(circle_at_20%_20%,#fff_0,#eaf1e9_55%,#dce7dc_100%)] text-[#244B36]"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm"><Sparkles size={22} /></span><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/80"><MessageCircle size={18} /></span><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/70"><FileText size={18} /></span></div>}
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf1e9] text-[#244B36]"><Icon size={19} /></span>
                <h3 className="mt-4 text-lg font-extrabold">{feature.title}</h3>
                <p className="mt-2 min-h-[72px] text-sm leading-6 text-slate-500">{feature.body}</p>
                <Link href={href} className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#244B36] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#244B36]">
                  {feature.cta}<ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
                </Link>
              </article>;
            })}
          </div>
        </div>
      </section>

      <section id="about" className="scroll-mt-8 mx-auto grid max-w-[1320px] gap-8 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[0.7fr_1.3fr] lg:items-center lg:px-12">
        <div><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#78866A]">{text.nav.about}</p><h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{text.aboutTitle}</h2></div>
        <p className="max-w-3xl text-base leading-8 text-slate-600">{text.aboutBody}</p>
      </section>

      <section id="how" className="scroll-mt-8 bg-[#EAF0E8] py-20 sm:py-24">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#55705C]">{text.nav.how}</p><h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{text.howTitle}</h2>
          <div className="mt-9 grid gap-4 md:grid-cols-3">{text.steps.map((step) => <article key={step.title} className="rounded-2xl border border-white/80 bg-white/75 p-6"><h3 className="text-lg font-extrabold">{step.title}</h3><p className="mt-3 text-sm leading-6 text-slate-600">{step.body}</p></article>)}</div>
        </div>
      </section>

      <section id="audience" className="scroll-mt-8 mx-auto max-w-[1320px] px-5 py-20 sm:px-8 sm:py-24 lg:px-12">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#78866A]">{text.nav.audience}</p><h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{text.audienceTitle}</h2>
        <ul className="mt-8 grid gap-3 md:grid-cols-3">{text.audience.map((item) => <li key={item} className="flex items-start gap-3 rounded-2xl border border-[#e8ece6] bg-white p-5 text-sm font-semibold leading-6 text-slate-700"><Check size={18} className="mt-0.5 shrink-0 text-[#55705C]" />{item}</li>)}</ul>
      </section>

      <section className="border-y border-[#e9ede7] bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-[1000px] px-5 sm:px-8">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#78866A]">FAQ</p><h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{text.faqTitle}</h2>
          <div className="mt-8 divide-y divide-slate-100">{text.faq.map((item) => <details key={item.question} className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-slate-800 marker:content-none">{item.question}<span className="text-xl text-[#78866A] transition group-open:rotate-45">+</span></summary><p className="max-w-3xl pt-3 text-sm leading-6 text-slate-500">{item.answer}</p></details>)}</div>
        </div>
      </section>

      <section id="support" className="scroll-mt-8 mx-auto max-w-[1320px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
        <div className="flex flex-col justify-between gap-6 rounded-[26px] bg-[#244B36] p-7 text-white sm:p-10 lg:flex-row lg:items-center">
          <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-white/60">{text.nav.support}</p><h2 className="mt-2 text-2xl font-black sm:text-3xl">{text.supportTitle}</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-white/75">{text.supportBody}</p></div>
          <Link href="/support-project" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#244B36] transition hover:bg-[#edf3ec]">{text.nav.support}<ArrowRight size={16} /></Link>
        </div>
      </section>

      <footer className="border-t border-[#e9ede7] bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-3 px-5 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12"><span className="font-extrabold text-slate-700">{brand.name}</span><span>{text.footer}</span><div className="flex gap-4"><Link href="/login" className="font-semibold hover:text-[#244B36]">{text.nav.login}</Link><Link href="/register" className="font-semibold hover:text-[#244B36]">{text.nav.register}</Link></div></div>
      </footer>
    </main>
  );
}
