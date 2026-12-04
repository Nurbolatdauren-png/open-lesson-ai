"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LayoutDashboard, FolderOpen, Settings, X, LifeBuoy, Shield, PanelLeftClose, PanelLeftOpen, Gamepad2, Swords } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { tools } from "@/lib/tool-catalog";
import { brand } from "@/lib/brand";

type Props = { isOpen: boolean; onClose: () => void; collapsed: boolean; onToggle: () => void };
export default function Sidebar({ isOpen, onClose, collapsed, onToggle }: Props) {
  const pathname = usePathname();
  const { locale } = useApp();
  const text = translations[locale];
  const ru = locale === "ru";
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/account", { cache: "no-store", signal: controller.signal }).then(async response => {
      if (!response.ok) return;
      const data = await response.json();
      if (!controller.signal.aborted) setAdmin(data?.profile?.role === "admin" || data?.profile?.role === "super_admin");
    }).catch(() => {});
    return () => controller.abort();
  }, []);
  const groups = [
    { title: "", items: [{ href: "/dashboard", icon: LayoutDashboard, label: text.appNav.dashboard }] },
    { title: ru ? "AI-инструменты" : "AI құралдар", items: tools.filter(tool => tool.href !== "/workspace" && tool.href !== "/games").map(tool => ({ ...tool, label: tool.title[locale] })) },
    { title: ru ? "Рабочее пространство" : "Жұмыс кеңістігі", items: [{ href: "/workspace", icon: FolderOpen, label: text.appNav.workspace }, { href: "/projects", icon: FolderOpen, label: text.appNav.projects }] },
    { title: ru ? "Интерактив" : "Интерактив", items: [{ href: "/games", icon: Gamepad2, label: ru ? "Игры" : "Ойындар" }, { href: "/arena", icon: Swords, label: "Арена" }] },
    { title: ru ? "Дополнительно" : "Қосымша", items: [{ href: "/support", icon: LifeBuoy, label: text.appNav.support }, { href: "/settings", icon: Settings, label: text.appNav.settings }, ...(admin ? [{ href: "/admin", icon: Shield, label: text.appNav.admin }] : [])] },
  ];
  return <aside id="app-navigation" role={isOpen ? "dialog" : undefined} aria-modal={isOpen || undefined} aria-label={text.sidebar.menu} className={`app-sidebar fixed left-0 top-0 z-50 flex h-dvh w-[260px] max-w-[calc(100vw-32px)] flex-col border-r border-border bg-surface transition-transform lg:visible lg:translate-x-0 ${isOpen ? "visible translate-x-0" : "invisible -translate-x-full"} ${collapsed ? "ul-sidebar-collapsed lg:w-[76px]" : ""}`}>
    <div className="flex h-[76px] shrink-0 items-center justify-between gap-1 border-b border-border px-4"><Link href="/dashboard" onClick={onClose} className="ul-wordmark" aria-label={brand.name}><span className="ul-mark">U<span>•</span></span><span className="ul-sidebar-label">{brand.name}</span></Link><button onClick={onClose} className="ul-icon-button lg:hidden" aria-label={text.sidebar.closeMenu}><X size={20} /></button></div>
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label={text.sidebar.menu}>{groups.map((group,index) => <div key={index}>{group.title && <p className="ul-sidebar-label mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted">{group.title}</p>}<div className="space-y-1">{group.items.map(item => <Link href={item.href} key={item.href} onClick={onClose} aria-current={pathname === item.href ? "page" : undefined} title={item.label} className={`ul-nav-item ${pathname === item.href ? "active" : ""}`}><item.icon size={19} className="shrink-0" strokeWidth={1.8} /><span className="ul-sidebar-label">{item.label}</span></Link>)}</div></div>)}</nav>
    <div className="border-t border-border p-3"><button type="button" onClick={onToggle} className="ul-nav-item hidden w-full lg:flex" aria-label={ru ? "Свернуть или развернуть меню" : "Мәзірді жинау немесе ашу"} aria-expanded={!collapsed}>{collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}<span className="ul-sidebar-label">{ru ? "Свернуть меню" : "Мәзірді жинау"}</span></button><p className="ul-sidebar-label mt-3 px-3 text-[10px] text-muted">{brand.slogan[locale]}</p></div>
  </aside>;
}
