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
    pathname.startsWith("/join/") ||
    ["/login", "/register", "/forgot-password", "/reset-password"].includes(pathname)
  ) return <>{children}</>;

  return (
    <div className="min-h-screen bg-background">

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Content */}
      <div className="min-h-screen lg:ml-[270px]">

        {/* Header */}
        <Header
          onMenuClick={() => setSidebarOpen(true)}
        />

        {/* Page Content */}
        <main className="px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
          {children}
        </main>

      </div>
    </div>
  );
}