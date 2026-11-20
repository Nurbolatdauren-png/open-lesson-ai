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
  X,
  GraduationCap,
  MessageSquareText,
  ImagePlus,
  LifeBuoy,
  PanelsTopLeft,
  Shield,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import Logo from "@/components/brand/Logo";
import { IconButton } from "@/components/ui/button";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

type AppNavigationKey = keyof typeof translations.kk.appNav;

interface NavItem {
  key: AppNavigationKey;
  href: string;
  icon: LucideIcon;
}

interface NavGroup {
  labelKey: "groupPlanning" | "groupMaterials" | "groupGames" | "groupWorkspace" | "groupSystem";
  items: NavItem[];
}

const homeItem: NavItem = { key: "dashboard", href: "/dashboard", icon: LayoutDashboard };

const navGroups: NavGroup[] = [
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
    labelKey: "groupGames",
    items: [{ key: "games", href: "/games", icon: Gamepad2 }],
  },
  {
    labelKey: "groupWorkspace",
    items: [
      { key: "assistant", href: "/ai-chat", icon: MessageSquareText },
      { key: "projects", href: "/projects", icon: FolderOpen },
      { key: "workspace", href: "/workspace", icon: PanelsTopLeft },
    ],
  },
];

const systemItems: NavItem[] = [
  { key: "support", href: "/support", icon: LifeBuoy },
  { key: "settings", href: "/settings", icon: Settings },
];

export function isNavItemActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Sidebar({ isOpen, onClose, collapsed = false, onToggleCollapse }: SidebarProps) {
  const pathname = usePathname();
  const { locale, teacherName } = useApp();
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
        .catch(() => { if (active) setAdminRole(false); });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, []);

  const width = collapsed ? 76 : 264;

  function renderItem(item: NavItem) {
    const Icon = item.icon;
    const active = isNavItemActive(pathname, item.href);
    const label = text.appNav[item.key];
    return (
      <Link
        key={item.key}
        href={item.href}
        onClick={onClose}
        aria-current={active ? "page" : undefined}
        title={collapsed ? label : undefined}
        className="ui-nav-item"
        data-active={active}
        style={collapsed ? { justifyContent: "center", padding: "0 10px" } : undefined}
      >
        <Icon size={19} strokeWidth={active ? 2.2 : 1.9} className="ui-nav-item__icon" aria-hidden />
        {!collapsed && <span className="truncate">{label}</span>}
      </Link>
    );
  }

  return (
    <aside
      className="app-sidebar fixed left-0 top-0 z-50 flex h-dvh flex-col border-r transition-[width] duration-200 ease-out"
      style={{
        width,
        borderColor: "var(--color-border)",
        background: "var(--color-surface)",
      }}
      data-open={isOpen}
      aria-label={text.sidebar.menu}
    >
      {/* Логотип */}
      <div
        className="flex h-[68px] flex-none items-center border-b px-4"
        style={{ borderColor: "var(--color-border)", justifyContent: collapsed ? "center" : "space-between" }}
      >
        <Link href="/dashboard" onClick={onClose} className="flex items-center" aria-label={text.brand.name}>
          {collapsed ? <Logo variant="mark" size={34} /> : <Logo size={30} />}
        </Link>
        <IconButton
          label={text.sidebar.closeMenu}
          size="sm"
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
          className=""
        >
          <X size={18} />
        </IconButton>
      </div>

      {/* Навигация */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4">
        <div className="ui-nav-group">{renderItem(homeItem)}</div>
        {navGroups.map((group) => (
          <div key={group.labelKey} className="ui-nav-group">
            {!collapsed && <p className="ui-nav-group__label">{text.sidebar[group.labelKey]}</p>}
            {collapsed && <div className="mx-2 my-2 h-px" style={{ background: "var(--color-border)" }} aria-hidden />}
            <div className="space-y-0.5">{group.items.map(renderItem)}</div>
          </div>
        ))}
        <div className="ui-nav-group">
          {!collapsed && <p className="ui-nav-group__label">{text.sidebar.groupSystem}</p>}
          {collapsed && <div className="mx-2 my-2 h-px" style={{ background: "var(--color-border)" }} aria-hidden />}
          <div className="space-y-0.5">
            {systemItems.map(renderItem)}
            {adminRole && renderItem({ key: "admin", href: "/admin", icon: Shield })}
          </div>
        </div>
      </nav>

      {/* Профиль + сворачивание */}
      <div className="flex-none border-t p-3" style={{ borderColor: "var(--color-border)" }}>
        <Link
          href="/settings"
          onClick={onClose}
          className="ui-nav-item"
          data-active={pathname === "/settings"}
          style={collapsed ? { justifyContent: "center", padding: "0 10px" } : undefined}
          title={collapsed ? teacherName : undefined}
        >
          <span
            className="flex h-8 w-8 flex-none items-center justify-center rounded-full text-[13px] font-bold"
            style={{ background: "var(--color-accent-soft)", color: "var(--color-accent-soft-fg)" }}
            aria-hidden
          >
            {teacherName.trim().charAt(0).toUpperCase() || <UserRound size={16} />}
          </span>
          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold" style={{ color: "var(--color-fg)" }}>{teacherName}</span>
              <span className="block text-[11px]" style={{ color: "var(--color-fg-subtle)" }}>{text.sidebar.profile}</span>
            </span>
          )}
        </Link>
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="ui-nav-item mt-1 hidden w-full lg:flex"
            style={collapsed ? { justifyContent: "center", padding: "0 10px" } : undefined}
            aria-label={collapsed ? text.sidebar.expand : text.sidebar.collapse}
            aria-expanded={!collapsed}
          >
            {collapsed ? <ChevronRight size={18} aria-hidden /> : <ChevronLeft size={18} aria-hidden />}
            {!collapsed && <span>{text.sidebar.collapse}</span>}
          </button>
        )}
      </div>
    </aside>
  );
}
