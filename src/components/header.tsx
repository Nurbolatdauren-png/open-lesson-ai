"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Bell, ChevronDown, LogOut, Menu, Moon, Settings, Shield, Sun } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import LanguageSwitcher from "@/components/language-switcher";
import { translations } from "@/lib/i18n";
import { IconButton } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/field";

interface HeaderProps {
  onMenuClick: () => void;
}

type HeaderProfile = { full_name: string; email: string; role: string; avatar_url: string | null };
type UserNotification = { id: string; title: string; body: string; href: string | null; read_at: string | null; created_at: string };

function isProfile(value: unknown): value is { profile: HeaderProfile } {
  return !!value && typeof value === "object" && "profile" in value &&
    !!value.profile && typeof value.profile === "object" &&
    "full_name" in value.profile && typeof value.profile.full_name === "string" &&
    "email" in value.profile && typeof value.profile.email === "string" &&
    "role" in value.profile && typeof value.profile.role === "string" &&
    "avatar_url" in value.profile && (typeof value.profile.avatar_url === "string" || value.profile.avatar_url === null);
}

function isNotifications(value: unknown): value is { notifications: UserNotification[]; unreadCount: number } {
  return !!value && typeof value === "object" && "notifications" in value && Array.isArray(value.notifications) &&
    "unreadCount" in value && typeof value.unreadCount === "number";
}

function safeHref(href: string | null) {
  return href && href.startsWith("/") && !href.startsWith("//") ? href : "/support";
}

export default function Header({ onMenuClick }: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme, teacherName, locale, notify } = useApp();
  const text = translations[locale];
  const [query, setQuery] = useState("");
  const [profile, setProfile] = useState<HeaderProfile | null>(null);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);

  const pageTitle = ({
    "/dashboard": text.appNav.dashboard,
    "/planner": text.appNav.planner,
    "/ai-chat": text.appNav.assistant,
    "/image-generator": text.appNav.images,
    "/open-lesson": text.appNav.openLesson,
    "/presentation": text.appNav.presentation,
    "/tasks": text.appNav.tasks,
    "/quiz": text.appNav.quiz,
    "/questions": text.appNav.questions,
    "/games": text.appNav.games,
    "/games/create": text.games.createTitle,
    "/games/ready": text.games.readyTitle,
    "/games/vowels-consonants": text.games.vowelsTitle,
    "/projects": text.appNav.projects,
    "/workspace": text.appNav.workspace,
    "/support": text.appNav.support,
    "/admin": text.appNav.admin,
    "/settings": text.appNav.settings,
  } as Record<string, string>)[pathname] || text.header.workspace;

  async function loadProfile() {
    try {
      const response = await fetch("/api/account", { cache: "no-store" });
      const result: unknown = await response.json();
      if (response.ok && isProfile(result)) setProfile(result.profile);
    } catch {
      setProfile(null);
    }
  }

  async function loadNotifications() {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      const result: unknown = await response.json();
      if (response.ok && isNotifications(result)) {
        setNotifications(result.notifications);
        setUnreadCount(result.unreadCount);
      }
    } catch {
      setNotifications([]);
      setUnreadCount(0);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProfile();
      void loadNotifications();
    }, 0);
    const refresh = window.setInterval(() => {
      void loadProfile();
      void loadNotifications();
    }, 60_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(refresh);
    };
  }, []);

  // Стеклянный эффект шапки только при прокрутке
  useEffect(() => {
    function onScroll() { setScrolled(window.scrollY > 8); }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Закрытие дропдаунов по клику вне и Escape
  useEffect(() => {
    if (!showNotifications && !showProfile) return;
    function onPointer(event: MouseEvent) {
      if (actionsRef.current && !actionsRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
        setShowProfile(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowNotifications(false);
        setShowProfile(false);
      }
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [showNotifications, showProfile]);

  function searchProjects(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(`/workspace${query.trim() ? `?search=${encodeURIComponent(query.trim())}` : ""}`);
  }

  async function changeTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      const response = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: next }),
      });
      if (!response.ok) {
        const result: unknown = await response.json();
        const message = result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : "Тақырып режимін Supabase-та сақтау мүмкін болмады.";
        notify(message);
      }
    } catch {
      notify("Тақырып құрылғыда өзгертілді, бірақ сервермен синхрондау сәтсіз аяқталды.");
    }
  }

  async function markAllRead() {
    if (!unreadCount) return;
    const response = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    if (!response.ok) {
      notify("Хабарландыруларды оқылды деп белгілеу мүмкін болмады.");
      return;
    }
    await loadNotifications();
  }

  async function markRead(id: string) {
    const response = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (response.ok) await loadNotifications();
  }

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      notify("Supabase publishable key конфигурацияланбаған.");
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      notify(`Аккаунттан шығу мүмкін болмады: ${error.message}`);
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  const displayName = profile?.full_name || teacherName;
  const roleLabel = profile?.role === "super_admin" ? "Super Admin" : profile?.role === "admin" ? text.header.admin : text.header.teacher;

  return (
    <header
      className={`app-header sticky top-0 z-30 flex h-[68px] items-center justify-between gap-3 border-b px-3 sm:px-6 lg:px-8 ${scrolled ? "is-scrolled" : ""}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <IconButton label={text.sidebar.menu} onClick={onMenuClick} className="lg:hidden" bordered>
          <Menu size={20} />
        </IconButton>
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-bold tracking-tight" style={{ color: "var(--color-fg)" }}>{pageTitle}</h2>
          <p className="hidden text-[11px] sm:block" style={{ color: "var(--color-fg-subtle)" }}>{text.header.workspace}</p>
        </div>
        <form onSubmit={searchProjects} className="ml-auto hidden w-[220px] md:block lg:w-[300px]">
          <SearchInput
            label={text.header.search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={text.header.search}
          />
        </form>
      </div>

      <div ref={actionsRef} className="flex shrink-0 items-center gap-1 sm:gap-2">
        <LanguageSwitcher />
        <IconButton
          label={theme === "dark" ? text.header.lightMode : text.header.darkMode}
          onClick={() => void changeTheme()}
        >
          {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
        </IconButton>

        <div className="relative">
          <IconButton
            label={text.header.notifications}
            onClick={() => {
              const next = !showNotifications;
              setShowNotifications(next);
              setShowProfile(false);
              if (next) void loadNotifications();
            }}
            aria-expanded={showNotifications}
            className="relative"
          >
            <Bell size={19} />
            {unreadCount > 0 && (
              <span
                className="absolute right-1.5 top-1.5 flex min-h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold"
                style={{ background: "var(--color-danger)", color: "#fff" }}
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </IconButton>
          {showNotifications && (
            <div className="app-dropdown absolute right-0 top-[52px] z-50 w-[min(360px,calc(100vw-1.5rem))] overflow-hidden rounded-[16px]">
              <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: "var(--color-border)" }}>
                <p className="text-sm font-bold" style={{ color: "var(--color-fg)" }}>{text.header.notifications}</p>
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  disabled={!unreadCount}
                  className="text-[11px] font-semibold disabled:opacity-40"
                  style={{ color: "var(--color-accent)" }}
                >
                  {text.header.markAllRead}
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.length ? notifications.map((item) => (
                  <Link
                    key={item.id}
                    href={safeHref(item.href)}
                    onClick={() => { setShowNotifications(false); if (!item.read_at) void markRead(item.id); }}
                    className="block border-b px-4 py-3 transition-colors last:border-b-0 hover:bg-[var(--color-surface-2)]"
                    style={{
                      borderColor: "var(--color-border)",
                      background: item.read_at ? undefined : "var(--color-accent-soft)",
                    }}
                  >
                    <span className="flex gap-2.5">
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                        style={{ background: item.read_at ? "transparent" : "var(--color-accent)" }}
                        aria-hidden
                      />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-bold" style={{ color: "var(--color-fg)" }}>{item.title}</span>
                        <span className="mt-0.5 block text-xs leading-5" style={{ color: "var(--color-fg-muted)" }}>{item.body}</span>
                        <span className="mt-1 block text-[10px]" style={{ color: "var(--color-fg-subtle)" }}>
                          {new Date(item.created_at).toLocaleString(locale === "ru" ? "ru-RU" : "kk-KZ")}
                        </span>
                      </span>
                    </span>
                  </Link>
                )) : (
                  <p className="p-6 text-center text-xs" style={{ color: "var(--color-fg-subtle)" }}>{text.header.emptyNotifications}</p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => { setShowProfile((open) => !open); setShowNotifications(false); }}
            aria-expanded={showProfile}
            aria-haspopup="menu"
            className="flex min-h-11 items-center gap-2 rounded-[10px] p-1 pr-1.5 transition-colors hover:bg-[var(--color-surface-3)] sm:pr-2"
          >
            <span
              className="flex h-9 w-9 flex-none items-center justify-center overflow-hidden rounded-full text-sm font-bold"
              style={{ background: "var(--color-accent)", color: "var(--color-accent-fg)" }}
            >
              {profile?.avatar_url
                ? <Image src={profile.avatar_url} alt="" width={36} height={36} unoptimized className="h-full w-full object-cover" />
                : displayName.trim().charAt(0).toUpperCase() || "М"}
            </span>
            <span className="hidden max-w-32 text-left lg:block">
              <span className="block truncate text-xs font-bold" style={{ color: "var(--color-fg)" }}>{displayName}</span>
              <span className="block text-[10px]" style={{ color: "var(--color-fg-subtle)" }}>{roleLabel}</span>
            </span>
            <ChevronDown size={14} className="hidden lg:block" style={{ color: "var(--color-fg-subtle)" }} aria-hidden />
          </button>
          {showProfile && (
            <div className="app-dropdown absolute right-0 top-[52px] z-50 w-60 rounded-[16px] p-1.5" role="menu">
              <div className="border-b px-3 py-2.5 lg:hidden" style={{ borderColor: "var(--color-border)" }}>
                <p className="truncate text-[13px] font-bold" style={{ color: "var(--color-fg)" }}>{displayName}</p>
                <p className="text-[11px]" style={{ color: "var(--color-fg-subtle)" }}>{roleLabel}</p>
              </div>
              <Link href="/settings" role="menuitem" onClick={() => setShowProfile(false)} className="ui-nav-item mt-1">
                <Settings size={16} aria-hidden /> {text.header.accountSettings}
              </Link>
              {(profile?.role === "admin" || profile?.role === "super_admin") && (
                <Link href="/admin" role="menuitem" onClick={() => setShowProfile(false)} className="ui-nav-item">
                  <Shield size={16} aria-hidden /> {text.appNav.admin}
                </Link>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => void signOut()}
                className="ui-nav-item w-full"
                style={{ color: "var(--color-danger)" }}
              >
                <LogOut size={16} aria-hidden /> {text.header.signOut}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
