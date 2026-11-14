import { ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";

export default function WelcomeSection({ teacherName = "Мұғалім" }: { teacherName?: string }) {
  return (
    <section className="animate-slide-up">

      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">

        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-purple-100 bg-purple-50 px-3 py-1.5">
            <Sparkles size={13} className="text-purple-600" />

            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700">
              Мұғалімнің AI жұмыс кеңістігі
            </span>
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl lg:text-[34px]">
            Қош келдіңіз, {teacherName}!{" "}
            <span>👋</span>
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-slate-500 sm:text-base">
            Бүгінгі сабағыңызды ерекше әрі қызықты етіңіз.
          </p>
        </div>

        <Link href="/planner" className="group flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#244B36] px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#1A3928]">
          <Sparkles size={17} />

          + Жаңа ҚМЖ жасау

          <ArrowRight
            size={16}
            className="transition-transform group-hover:translate-x-1"
          />
        </Link>

      </div>
    </section>
  );
}