"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ExternalLink, HeartHandshake, MessageCircle, Share2, UserRound } from "lucide-react";
import LanguageSwitcher from "@/components/language-switcher";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { BRAND_NAME } from "@/config/brand";

function getKaspiUrl() {
  const value = process.env.NEXT_PUBLIC_KASPI_DONATE_URL?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "kaspi.kz" || url.hostname.endsWith(".kaspi.kz"))
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

export default function SupportProjectPage() {
  const { locale, notify } = useApp();
  const text = translations[locale].projectSupport;
  const kaspiUrl = getKaspiUrl();

  async function shareSite() {
    const shareData = { title: BRAND_NAME, url: window.location.origin };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        notify(text.shared);
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareData.url);
      notify(text.copied);
    } catch {
      notify(text.copyFailed);
    }
  }

  return (
    <main className="support-page min-h-screen px-5 py-8 text-[#202923] sm:px-8 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-[#244B36] hover:underline"><ArrowLeft size={16} />{text.back}</Link>
          <LanguageSwitcher />
        </header>

        <section className="mt-10 grid overflow-hidden rounded-[28px] bg-[#244B36] text-white shadow-[0_28px_70px_rgba(27,58,39,0.16)] sm:mt-14 md:grid-cols-[1.05fr_0.95fr]">
          <div className="p-7 sm:p-10 lg:p-12">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold"><HeartHandshake size={15} />{text.eyebrow}</p>
            <h1 className="mt-5 max-w-3xl text-3xl font-black tracking-tight sm:text-5xl">{text.title}</h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">{text.intro}</p>
          </div>
          <div className="relative min-h-56 md:min-h-[340px]">
            <Image
              src="/images/ai-generated/teacher-materials.webp"
              alt={locale === "ru" ? "Учебные материалы и рабочее место учителя" : "Оқу материалдары мен мұғалімнің жұмыс кеңістігі"}
              fill
              sizes="(max-width: 768px) 100vw, 45vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#244B36]/35 via-transparent to-[#244B36]/10 md:from-[#244B36]/30" />
          </div>
        </section>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <section className="landing-feature rounded-2xl border border-[#e7ebe4] bg-white p-6 sm:p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eaf1e9] text-[#244B36]"><HeartHandshake size={21} /></div>
            <h2 className="mt-5 text-xl font-extrabold">{text.projectTitle}</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">{text.projectBody}</p>
          </section>
          <section className="landing-feature rounded-2xl border border-[#e7ebe4] bg-white p-6 sm:p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eaf1e9] text-[#244B36]"><UserRound size={21} /></div>
            <h2 className="mt-5 text-xl font-extrabold">{text.developerTitle}</h2>
            <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">{text.developer.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
        </div>

        <section className="landing-feature mt-6 rounded-2xl border border-[#e7ebe4] bg-white p-6 sm:p-8">
          <h2 className="text-xl font-extrabold">{text.eyebrow}</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Link href="/support?compose=developer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#244B36] px-4 text-sm font-bold text-white transition hover:bg-[#193a29]"><MessageCircle size={17} />{text.talk}</Link>
            {kaspiUrl
              ? <a href={kaspiUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#dce5dc] px-4 text-sm font-bold text-[#244B36] transition hover:bg-[#f5f8f4]"><ExternalLink size={16} />{text.kaspi}</a>
              : <button type="button" disabled title={text.kaspiUnavailable} className="inline-flex min-h-12 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-400">{text.kaspi}<span className="text-[11px]">— {text.kaspiUnavailable}</span></button>}
            <button type="button" onClick={() => void shareSite()} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#dce5dc] px-4 text-sm font-bold text-slate-700 transition hover:bg-[#f5f8f4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244B36]"><Share2 size={16} />{text.share}</button>
            <Link href="/support?compose=feedback" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#dce5dc] px-4 text-sm font-bold text-slate-700 transition hover:bg-[#f5f8f4]"><MessageCircle size={16} />{text.feedback}</Link>
          </div>
        </section>
        <footer className="py-8 text-center text-xs text-slate-400">{BRAND_NAME}</footer>
      </div>
    </main>
  );
}
