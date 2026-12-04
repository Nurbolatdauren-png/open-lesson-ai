"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "@/components/sidebar";
import Header from "@/components/header";

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [openedPath, setOpenedPath] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const drawerOpen = openedPath === pathname;
  useEffect(() => {
    if (!drawerOpen) return;
    const panel = document.getElementById("app-navigation");
    const previous = document.activeElement;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusables = () => Array.from(panel?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),[tabindex="0"]') || []).filter(item => item.getClientRects().length);
    focusables()[0]?.focus();
    function key(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); setOpenedPath(null); }
      if (event.key !== "Tab") return;
      const items = focusables(), first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    function resize() { if (window.innerWidth >= 1024) setOpenedPath(null); }
    window.addEventListener("keydown", key);
    window.addEventListener("resize", resize);
    return () => {
      document.body.style.overflow = oldOverflow;
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", resize);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [drawerOpen]);
  if (["/", "/support-project", "/login", "/register", "/forgot-password", "/reset-password", "/games"].includes(pathname) || pathname.startsWith("/join/") || pathname.startsWith("/games/")) return <>{children}</>;
  return <div className="app-shell min-h-screen bg-background">
    {drawerOpen && <div className="app-overlay fixed inset-0 z-40 lg:hidden" onClick={() => setOpenedPath(null)} />}
    <Sidebar isOpen={drawerOpen} onClose={() => setOpenedPath(null)} collapsed={collapsed} onToggle={() => setCollapsed(value => !value)} />
    <div inert={drawerOpen || undefined} className={`app-main-column relative z-[1] min-h-screen ${collapsed ? "lg:ml-[76px]" : "lg:ml-[260px]"}`}>
      <Header onMenuClick={() => setOpenedPath(pathname)} />
      <main id="workspace-content" className="relative min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-9">{children}</main>
    </div>
  </div>;
}
