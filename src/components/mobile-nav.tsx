"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CircleHelp,
  ClipboardCheck,
  FolderOpen,
  Gamepad2,
  GraduationCap,
  ImagePlus,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  MessageSquareText,
  MoreHorizontal,
  PanelsTopLeft,
  Presentation,
  Settings,
  Shield,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { isNavItemActive } from "@/components/sidebar";
import { IconButton } from "@/components/ui/button";

type AppNavigationKey = keyof typeof translations.kk.appNav;

const primary: { key: AppNavigationKey; href: string; icon: LucideIcon; labelKey: "home" | "tools" | "games" | "projects" }[] = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard, labelKey: "home" },
  { key: "planner", href: "/planner", icon: BookOpen, labelKey: "tools" },
  { key: "games", href: "/games", icon: Gamepad2, labelKey: "games" },
  { key: "projects", href: "/projects", icon: FolderOpen, labelKey: "projects" },
];

const moreGroups: { labelKey: "groupPlanning" | "groupMaterials" | "groupWorkspace" | "groupSystem"; items: { key: AppNavigationKey; href: string; icon: LucideIcon }[] }[] = [
  {
    labelKey: "groupPlanning",
    items: [
      { key: "planner", href: "/planner", icon: BookOpen },
      { key: "openLesson", href: "/open-lesson", icon: GraduationCap },
    ],
  },
  {
    labelKey: "groupMaterials",
    items: [
      { key: "presentation", href: "/presentation", icon: Presentation },
      { key: "tasks", href: "/tasks", icon: ListChecks },
      { key: "quiz", href: "/quiz", icon: ClipboardCheck },
      { key: "questions", href: "/questions", icon: CircleHelp },
      { key: "images", href: "/image-generator", icon: ImagePlus },
    ],
  },
  {
    labelKey: "groupWorkspace",
    items: [
      { key: "assistant", href: "/ai-chat", icon: MessageSquareText },
      { key: "workspace", href: "/workspace", icon: PanelsTopLeft },
    ],
  },
  {
    labelKey: "groupSystem",
    items: [
      { key: "support", href: "/support", icon: LifeBuoy },
      { key: "settings", href: "/settings", icon: Settings },
    ],
  },
];

export default function MobileNav() {
  const pathname = usePathname();
  const { locale } = useApp();
  const text = translations[locale];
  const [open, setOpen] = useState(false);
  const [adminRole, setAdminRole] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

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
        .catch(() => { if (active) setAdminRole(false); });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, []);

  // Закрытие при переходе: производное состояние вместо эффекта
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement as HTMLElement | null;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    const timer = window.setTimeout(() => {
      drawerRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
      restoreRef.current?.focus?.();
    };
  }, [open]);

  const moreActive = moreGroups.some((group) => group.items.some((item) => isNavItemActive(pathname, item.href)));

  return (
    <>
      <nav className="ui-bottom-nav lg:hidden" aria-label={text.sidebar.menu}>
        {primary.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(pathname, item.href);
          return (
            <Link key={item.key} href={item.href} className="ui-bottom-nav__item" data-active={active} aria-current={active ? "page" : undefined}>
              <Icon size={21} strokeWidth={active ? 2.3 : 1.9} aria-hidden />
              <span>{text.nav[item.labelKey]}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className="ui-bottom-nav__item"
          data-active={open || moreActive}
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-haspopup="dialog"
        >
          <MoreHorizontal size={21} strokeWidth={1.9} aria-hidden />
          <span>{text.nav.more}</span>
        </button>
      </nav>

      {open && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div
            className="app-overlay absolute inset-0"
            onPointerDown={(event) => {
              event.preventDefault();
              setOpen(false);
            }}
            aria-hidden
          />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={text.nav.moreTitle}
            className="ui-drawer"
          >
            <div className="ui-drawer__handle" aria-hidden />
            <div className="flex items-center justify-between px-5 pb-2 pt-1">
              <h2 className="text-base font-bold" style={{ color: "var(--color-fg)" }}>{text.nav.moreTitle}</h2>
              <IconButton
                label={text.nav.close}
                size="sm"
                onClick={(event) => {
                  event.stopPropagation();
                  setOpen(false);
                }}
              >
                <X size={18} />
              </IconButton>
            </div>
            <div className="px-3 pb-6">
              {moreGroups.map((group) => (
                <div key={group.labelKey} className="ui-nav-group">
                  <p className="ui-nav-group__label">{text.sidebar[group.labelKey]}</p>
                  <div className="grid grid-cols-2 gap-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isNavItemActive(pathname, item.href);
                      return (
                        <Link key={item.key} href={item.href} className="ui-nav-item" data-active={active} aria-current={active ? "page" : undefined}>
                          <Icon size={18} className="ui-nav-item__icon" aria-hidden />
                          <span className="truncate text-[13px]">{text.appNav[item.key]}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
              {adminRole && (
                <div className="ui-nav-group">
                  <Link href="/admin" className="ui-nav-item" data-active={isNavItemActive(pathname, "/admin")}>
                    <Shield size={18} className="ui-nav-item__icon" aria-hidden />
                    <span className="text-[13px]">{text.appNav.admin}</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
