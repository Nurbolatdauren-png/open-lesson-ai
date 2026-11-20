"use client";

import { FormEvent, useEffect, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Bell, ChevronDown, LogOut, Menu, Moon, Search, Settings, Sun } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import LanguageSwitcher from "@/components/language-switcher";
import { translations } from "@/lib/i18n";
import { brand } from "@/config/brand";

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

  return (
    <header className="app-header sticky top-0 z-30 flex h-[76px] items-center justify-between border-b px-3 sm:px-6 lg:px-10">
      <div className="flex min-w-0 items-center gap-4">
        <button onClick={onMenuClick} className="rounded-xl border border-slate-200 p-2.5 text-slate-600 transition hover:bg-slate-50 lg:hidden" aria-label="Мәзірді ашу"><Menu size={21} /></button>
        <div className="hidden shrink-0 sm:block">
          <p className="text-xs font-medium text-slate-400">{brand.name} / {text.header.workspace}</p>
          <h2 className="mt-0.5 text-sm font-bold text-navy">{pageTitle}</h2>
        </div>
        <form onSubmit={searchProjects} className="relative hidden w-[240px] md:block lg:ml-8 lg:w-[320px]">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" aria-label={text.header.search} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={text.header.search} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-xs text-navy outline-none transition placeholder:text-slate-400 focus:border-purple-300 focus:bg-white focus:ring-4 focus:ring-purple-50" />
        </form>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <div className="hidden items-center gap-2 rounded-full border border-[#E4E7E0] bg-[#EDF1E9] px-3 py-2 sm:flex"><span className="h-2 w-2 rounded-full bg-[#78866A]" /><span className="text-[11px] font-semibold text-[#244B36]">{text.header.assistant}</span></div>
        <LanguageSwitcher />
        <button type="button" onClick={() => void changeTheme()} className="rounded-xl border border-slate-200 p-2.5 text-slate-600 transition hover:bg-slate-50" aria-label={theme === "dark" ? text.header.lightMode : text.header.darkMode} title={theme === "dark" ? text.header.lightMode : text.header.darkMode}>{theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>

        <div className="relative">
          <button type="button" onClick={() => { const next = !showNotifications; setShowNotifications(next); setShowProfile(false); if (next) void loadNotifications(); }} className="relative rounded-xl border border-slate-200 p-2.5 text-slate-500 transition hover:bg-slate-50" aria-label={text.header.notifications} aria-expanded={showNotifications}>
            <Bell size={19} />{unreadCount > 0 && <span className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">{unreadCount > 9 ? "9+" : unreadCount}</span>}
          </button>
          {showNotifications && <div className="app-dropdown absolute right-0 top-14 z-50 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><p className="text-sm font-bold text-navy">{text.header.notifications}</p><button type="button" onClick={() => void markAllRead()} disabled={!unreadCount} className="text-[11px] font-semibold text-[#244B36] disabled:text-slate-300">{text.header.markAllRead}</button></div>
            <div className="max-h-80 overflow-y-auto">
              {notifications.length ? notifications.map((item) => <Link key={item.id} href={safeHref(item.href)} onClick={() => { setShowNotifications(false); if (!item.read_at) void markRead(item.id); }} className={`block border-b border-slate-50 px-4 py-3 hover:bg-slate-50 ${item.read_at ? "" : "bg-[#F6F7F4]"}`}><div className="flex gap-2"><span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.read_at ? "bg-transparent" : "bg-[#244B36]"}`} /><span><span className="block text-xs font-bold text-navy">{item.title}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{item.body}</span><span className="mt-1 block text-[10px] text-slate-400">{new Date(item.created_at).toLocaleString(locale === "ru" ? "ru-RU" : "kk-KZ")}</span></span></div></Link>) : <p className="p-5 text-center text-xs text-slate-400">{text.header.emptyNotifications}</p>}
            </div>
          </div>}
        </div>

        <div className="relative">
          <button type="button" onClick={() => { setShowProfile((open) => !open); setShowNotifications(false); }} aria-expanded={showProfile} className="flex items-center gap-2 rounded-xl p-1 transition hover:bg-slate-50">
            <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#244B36] text-sm font-semibold text-white">{profile?.avatar_url ? <Image src={profile.avatar_url} alt="" width={36} height={36} unoptimized className="h-full w-full object-cover" /> : displayName.trim().charAt(0).toUpperCase() || "М"}</div>
            <span className="hidden max-w-36 text-left sm:block"><span className="block truncate text-xs font-bold text-navy">{displayName}</span><span className="mt-0.5 block text-[10px] text-slate-400">{profile?.role === "super_admin" ? "Super Admin" : profile?.role === "admin" ? text.header.admin : text.header.teacher}</span></span>
            <ChevronDown size={14} className="hidden text-slate-400 sm:block" />
          </button>
          {showProfile && <div className="app-dropdown absolute right-0 top-14 z-50 w-56 rounded-2xl border border-slate-200 bg-white p-2">
            <Link href="/settings" onClick={() => setShowProfile(false)} className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"><Settings size={16} /> {text.header.accountSettings}</Link>
            {(profile?.role === "admin" || profile?.role === "super_admin") && <Link href="/admin" onClick={() => setShowProfile(false)} className="block rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">{text.appNav.admin}</Link>}
            <button type="button" onClick={() => void signOut()} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50"><LogOut size={16} /> {text.header.signOut}</button>
          </div>}
        </div>
      </div>
    </header>
  );
}
