import type { Metadata } from "next";
import "./globals.css";
import LayoutShell from "@/components/layout-shell";
import { AppProvider } from "@/components/app-provider";

export const metadata: Metadata = {
  title: "OPEN LESSON AI — Мұғалімнің AI платформасы",
  description:
    "Қазақстан мұғалімдеріне арналған сабақ жоспары мен оқу материалдарын жасау платформасы.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="kk" data-scroll-behavior="smooth">
      <body>
        <AppProvider>
          <LayoutShell>{children}</LayoutShell>
        </AppProvider>
      </body>
    </html>
  );
}