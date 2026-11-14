"use client";

import { FormEvent, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Search, Bell, Menu, Moon, Sun, Sparkles } from "lucide-react";
import { useApp } from "@/components/app-provider";

interface HeaderProps {
  onMenuClick: () => void;
}

export default function Header({
  onMenuClick,
}: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme, projects, teacherName } = useApp();
  const [query, setQuery] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);
  const pageTitle = pathname === "/" ? "Басты бет" :
    pathname === "/planner" ? "ҚМЖ жасау" :
    pathname === "/ai-chat" ? "AI көмекші" :
    pathname === "/image-generator" ? "Сурет жасау" :
    pathname === "/open-lesson" ? "Ашық сабақ жасау" :
    pathname === "/presentation" ? "Презентация жасау" :
    pathname === "/tasks" ? "Тапсырма құрастыру" :
    pathname === "/quiz" ? "Тест жасау" :
    pathname === "/questions" ? "Сұрақтар мен жауаптар" :
    pathname === "/projects" ? "Менің жобаларым" :
    pathname === "/settings" ? "Баптаулар" : "Жұмыс кеңістігі";

  function searchProjects(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(`/projects${query.trim() ? `?search=${encodeURIComponent(query.trim())}` : ""}`);
  }

  return (
    <header className="sticky top-0 z-30 flex h-[82px] items-center justify-between border-b border-slate-200/80 bg-white px-4 sm:px-6 lg:px-10">

      {/* Left */}
      <div className="flex items-center gap-4">

        <button
          onClick={onMenuClick}
          className="rounded-xl border border-slate-200 p-2.5 text-slate-600 transition hover:bg-slate-50 lg:hidden"
          aria-label="Мәзірді ашу"
        >
          <Menu size={21} />
        </button>

        <div className="hidden sm:block">
          <p className="text-xs font-medium text-slate-400">
            OPEN LESSON AI / Жұмыс кеңістігі
          </p>

          <h2 className="mt-0.5 text-sm font-bold text-navy">
            {pageTitle}
          </h2>
        </div>

        <form onSubmit={searchProjects} className="relative hidden w-[260px] md:block lg:ml-8 lg:w-[320px]">
          <Search
            size={17}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="text"
            aria-label="Жобалардан іздеу"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Жобалардан іздеу..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-xs text-navy outline-none transition placeholder:text-slate-400 focus:border-purple-300 focus:bg-white focus:ring-4 focus:ring-purple-50"
          />
        </form>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2 sm:gap-4">

        {/* AI Status */}
        <div className="hidden items-center gap-2 rounded-full border border-[#E4E7E0] bg-[#EDF1E9] px-3 py-2 sm:flex">
          <span className="h-2 w-2 rounded-full bg-[#78866A]" />

          <span className="text-[11px] font-semibold text-[#244B36]">
            AI көмекші
          </span>
        </div>

        <button
          type="button"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="rounded-xl border border-slate-200 p-2.5 text-slate-600 transition hover:bg-slate-50"
          aria-label={theme === "dark" ? "Жарық режимін қосу" : "Қараңғы режимді қосу"}
          title={theme === "dark" ? "Жарық режимі" : "Қараңғы режим"}
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowNotifications((shown) => !shown)}
            className="relative rounded-xl border border-slate-200 p-2.5 text-slate-500 transition hover:bg-slate-50"
            aria-label="Хабарландырулар"
            aria-expanded={showNotifications}
          >
            <Bell size={19} />
            {projects.length > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full border-2 border-white bg-red-500" />}
          </button>
          {showNotifications && <div className="absolute right-0 top-14 z-50 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-xl"><p className="text-sm font-bold text-navy">Хабарландырулар</p><p className="mt-2 text-xs leading-5 text-slate-500">{projects.length ? `${projects.length} жобаңыз осы браузерде сақталған.` : "Әзірге жаңа хабарландыру жоқ. Алғашқы материалыңызды жасап көріңіз."}</p><Link href="/projects" onClick={() => setShowNotifications(false)} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-purple-600"><Sparkles size={13} /> Жобаларымды ашу</Link></div>}
        </div>

        {/* Divider */}
        <div className="hidden h-8 w-px bg-slate-200 sm:block" />

        {/* Profile */}
        <Link href="/settings" className="flex items-center gap-2.5 rounded-xl p-1 transition hover:bg-slate-50">

          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#244B36] text-sm font-semibold text-white">
            {teacherName.trim().charAt(0).toUpperCase() || "М"}
          </div>

          <div className="hidden text-left sm:block">
            <p className="text-xs font-bold text-navy">
              {teacherName}
            </p>

            <p className="mt-0.5 text-[10px] text-slate-400">
              Мұғалім профилі
            </p>
          </div>
        </Link>

      </div>
    </header>
  );
}