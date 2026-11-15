"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  BookOpen,
  Presentation,
  ListChecks,
  CircleHelp,
  FolderOpen,
  Settings,
  Sparkles,
  X,
  GraduationCap,
  MessageSquareText,
  ImagePlus,
  LifeBuoy,
  PanelsTopLeft,
  Shield,
} from "lucide-react";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const menuItems = [
  { label: "Басты бет", href: "/", icon: LayoutDashboard },
  { label: "AI көмекші", href: "/ai-chat", icon: MessageSquareText },
  { label: "Сурет жасау", href: "/image-generator", icon: ImagePlus },
  { label: "ҚМЖ жасау", href: "/planner", icon: BookOpen },
  { label: "Ашық сабақ жасау", href: "/open-lesson", icon: GraduationCap },
  { label: "Презентация жасау", href: "/presentation", icon: Presentation },
  { label: "Тапсырма құрастыру", href: "/tasks", icon: ListChecks },
  { label: "Тест және сұрақтар", href: "/questions", icon: CircleHelp },
  { label: "Менің жобаларым", href: "/projects", icon: FolderOpen },
  { label: "Жұмыс кеңістігі", href: "/workspace", icon: PanelsTopLeft },
  { label: "Қолдау орталығы", href: "/support", icon: LifeBuoy },
  { label: "Баптаулар", href: "/settings", icon: Settings },
];

export default function Sidebar({
  isOpen,
  onClose,
}: SidebarProps) {
  const pathname = usePathname();
  const [adminRole, setAdminRole] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void fetch("/api/account", { cache: "no-store" })
        .then(async (response) => {
          const result: unknown = await response.json();
          if (!active || !response.ok || !result || typeof result !== "object" || !("profile" in result)) return;
          const profile = result.profile;
          if (!profile || typeof profile !== "object" || !("role" in profile)) return;
          setAdminRole(profile.role === "admin" || profile.role === "super_admin");
        })
        .catch(() => {
          if (active) setAdminRole(false);
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const visibleItems = adminRole
    ? [...menuItems, { label: "Әкімші панелі", href: "/admin", icon: Shield }]
    : menuItems;

  return (
    <aside
      className={`
        fixed left-0 top-0 z-50
        flex h-screen w-[270px] flex-col
        border-r border-slate-200 bg-white
        transition-transform duration-300 ease-in-out
        lg:static lg:translate-x-0
        lg:fixed lg:z-50
        ${isOpen ? "translate-x-0" : "-translate-x-full"}
      `}
    >
      {/* Logo */}
      <div className="flex h-[82px] items-center justify-between border-b border-slate-100 px-6">

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#244B36] text-white">
            <GraduationCap size={25} strokeWidth={2.2} />
          </div>

          <div>
            <h1 className="text-[17px] font-extrabold tracking-tight text-navy">
              OPEN LESSON
            </h1>

            <div className="flex items-center gap-1">
              <Sparkles size={11} className="text-purple-500" />
              <span className="text-[10px] font-bold uppercase tracking-[2px] text-slate-400">
                AI PLATFORM
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={onClose}
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 lg:hidden"
          aria-label="Мәзірді жабу"
        >
          <X size={20} />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-4 py-7">

        <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[1.8px] text-slate-400">
          МӘЗІР
        </p>

        <nav className="space-y-1.5">
          {visibleItems.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={onClose}
                aria-current={pathname === item.href ? "page" : undefined}
                className={`
                  group flex w-full items-center gap-3
                  rounded-xl px-3 py-3 text-left
                  text-[13px] font-semibold transition-all
                  ${
                    pathname === item.href
                      ? "bg-[#EDF1E9] text-[#244B36]"
                      : "text-slate-500 hover:bg-slate-50 hover:text-navy"
                  }
                `}
              >
                <Icon
                  size={19}
                  strokeWidth={2}
                  className={
                    pathname === item.href
                      ? "text-[#244B36]"
                      : "text-slate-400 group-hover:text-purple-600"
                  }
                />

                <span>{item.label}</span>

                {pathname === item.href && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-white" />
                )}
              </Link>
            );
          })}
        </nav>

      </div>

      {/* Bottom Upgrade Card */}
      <div className="border-t border-slate-100 p-4">

        <div className="rounded-2xl border border-[#E4E7E0] bg-[#EDF1E9] p-4">

          <div>
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#244B36]">
              <Sparkles size={19} />
            </div>

            <h3 className="text-sm font-bold text-[#252923]">
              OPEN LESSON AI
            </h3>

            <p className="mt-1 text-[11px] leading-relaxed text-[#777D75]">
              Сабақ материалдарын бір жұмыс кеңістігінде дайындаңыз.
            </p>

            <Link href="/ai-chat" onClick={onClose} className="mt-4 block w-full rounded-lg bg-[#244B36] px-3 py-2 text-center text-xs font-bold text-white transition hover:bg-[#1A3928]">
              AI көмекшіні ашу
            </Link>
          </div>
        </div>

        <p className="mt-4 text-center text-[10px] text-slate-400">
          © 2026 OPEN LESSON AI
        </p>

      </div>
    </aside>
  );
}