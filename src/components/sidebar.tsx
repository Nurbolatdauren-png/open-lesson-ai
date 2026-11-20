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
  Gamepad2,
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
import type { LucideIcon } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { brand } from "@/config/brand";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

type AppNavigationKey = keyof typeof translations.kk.appNav;

const menuItems: { key: AppNavigationKey; href: string; icon: LucideIcon }[] = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { key: "assistant", href: "/ai-chat", icon: MessageSquareText },
  { key: "images", href: "/image-generator", icon: ImagePlus },
  { key: "planner", href: "/planner", icon: BookOpen },
  { key: "openLesson", href: "/open-lesson", icon: GraduationCap },
  { key: "presentation", href: "/presentation", icon: Presentation },
  { key: "tasks", href: "/tasks", icon: ListChecks },
  { key: "questions", href: "/questions", icon: CircleHelp },
  { key: "games", href: "/games", icon: Gamepad2 },
  { key: "projects", href: "/projects", icon: FolderOpen },
  { key: "workspace", href: "/workspace", icon: PanelsTopLeft },
  { key: "support", href: "/support", icon: LifeBuoy },
  { key: "settings", href: "/settings", icon: Settings },
];

export default function Sidebar({
  isOpen,
  onClose,
}: SidebarProps) {
  const pathname = usePathname();
  const { locale } = useApp();
  const text = translations[locale];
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
    ? [...menuItems, { key: "admin" as AppNavigationKey, href: "/admin", icon: Shield }]
    : menuItems;

  return (
    <aside
      className={`
        app-sidebar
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
      <div className="flex h-[76px] items-center justify-between border-b border-slate-100 px-6">

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#244B36] text-white">
            <GraduationCap size={25} strokeWidth={2.2} />
          </div>

          <div>
            <h1 className="text-[17px] font-extrabold tracking-tight text-navy">
              {brand.shortName}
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
          aria-label={text.sidebar.closeMenu}
        >
          <X size={20} />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-4 py-7">

        <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[1.8px] text-slate-400">
          {text.sidebar.menu}
        </p>

        <nav className="space-y-1.5">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href === "/games" && pathname.startsWith("/games/"));

            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={onClose}
                aria-current={isActive ? "page" : undefined}
                className={`
                  group flex w-full items-center gap-3
                  rounded-xl px-3 py-3 text-left
                  text-[13px] font-semibold transition-all
                  ${
                    isActive
                      ? "bg-[#EDF1E9] text-[#244B36]"
                      : "text-slate-500 hover:bg-slate-50 hover:text-navy"
                  }
                `}
              >
                <Icon
                  size={19}
                  strokeWidth={2}
                  className={
                    isActive
                      ? "text-[#244B36]"
                      : "text-slate-400 group-hover:text-purple-600"
                  }
                />

                <span>{text.appNav[item.key]}</span>

                {isActive && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#78866A]" />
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
              {brand.name}
            </h3>

            <p className="mt-1 text-[11px] leading-relaxed text-[#777D75]">
              {text.sidebar.description}
            </p>

            <Link href="/ai-chat" onClick={onClose} className="mt-4 block w-full rounded-lg bg-[#244B36] px-3 py-2 text-center text-xs font-bold text-white transition hover:bg-[#1A3928]">
              {text.sidebar.openAssistant}
            </Link>
          </div>
        </div>

        <p className="mt-4 text-center text-[10px] text-slate-400">
          © 2026 {brand.name}
        </p>

      </div>
    </aside>
  );
}