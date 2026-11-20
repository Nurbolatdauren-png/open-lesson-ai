"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "@/components/sidebar";
import Header from "@/components/header";
import MobileNav from "@/components/mobile-nav";

interface LayoutShellProps {
  children: React.ReactNode;
}

const COLLAPSE_KEY = "ustazlab:sidebar-collapsed";

const bareRoutes = [
  "/",
  "/support-project",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/games",
  "/games/ready",
  "/games/vowels-consonants",
];

export default function LayoutShell({ children }: LayoutShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarVisible, setSidebarVisible] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();

  // Восстановление состояния свёрнутого сайдбара
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
      } catch {
        setCollapsed(false);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function toggleCollapse() {
    setCollapsed((value) => {
      const next = !value;
      try { localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0"); } catch { /* приватный режим */ }
      return next;
    });
  }

  function openSidebar() {
    setSidebarVisible(true);
    setSidebarOpen(true);
  }

  function closeSidebar() {
    setSidebarOpen(false);
    setSidebarVisible(false);
  }

  // Закрытие мобильного меню при переходе: производное состояние
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setSidebarOpen(false);
  }

  // Escape закрывает мобильное меню
  useEffect(() => {
    if (!sidebarOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setSidebarOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sidebarOpen]);

  if (
    bareRoutes.includes(pathname) ||
    pathname.startsWith("/join/") ||
    pathname.startsWith("/games/play/")
  ) {
    return <>{children}</>;
  }

  const sidebarWidth = !sidebarVisible ? 0 : collapsed ? 76 : 264;

  return (
    <div className="app-shell min-h-dvh" style={{ background: "var(--color-bg)" }}>
      {sidebarOpen && (
        <div
          className="app-overlay fixed inset-0 z-40 lg:hidden"
          onPointerDown={(event) => {
            event.preventDefault();
            setSidebarOpen(false);
          }}
          aria-hidden
        />
      )}

      {sidebarVisible && <Sidebar
        isOpen={sidebarOpen}
        onClose={closeSidebar}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />}

      <div
        className="app-main-column relative z-[1] min-h-dvh transition-[padding] duration-200 ease-out"
        style={{ paddingLeft: 0 }}
        data-sidebar-width={sidebarWidth}
      >
        <Header onMenuClick={openSidebar} />
        <main className="relative px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
