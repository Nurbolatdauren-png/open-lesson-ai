"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "@/components/sidebar";
import Header from "@/components/header";

interface LayoutShellProps {
  children: React.ReactNode;
}

export default function LayoutShell({
  children,
}: LayoutShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();

  if (
    ["/", "/support-project"].includes(pathname) ||
    pathname.startsWith("/join/") ||
    ["/login", "/register", "/forgot-password", "/reset-password"].includes(pathname)
  ) return <>{children}</>;

  // Игровые страницы публичны, но рендерятся в общем shell (sidebar + header),
  // чтобы навигация и переключатель языка оставались доступными.
  if (pathname === "/games" || pathname.startsWith("/games/")) {
    return (
      <div className="app-shell min-h-screen bg-background">
        {sidebarOpen && (
          <div
            className="app-overlay fixed inset-0 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
        <div className="app-main-column relative z-[1] min-h-screen lg:ml-[270px]">
          <Header onMenuClick={() => setSidebarOpen(true)} />
          <main className="relative px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
            {children}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell min-h-screen bg-background">

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="app-overlay fixed inset-0 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Content */}
      <div className="app-main-column relative z-[1] min-h-screen lg:ml-[270px]">

        {/* Header */}
        <Header
          onMenuClick={() => setSidebarOpen(true)}
        />

        {/* Page Content */}
        <main className="relative px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
          {children}
        </main>

      </div>
    </div>
  );
}