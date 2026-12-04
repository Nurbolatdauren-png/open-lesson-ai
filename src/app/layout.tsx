import type { Metadata } from "next";
import "./globals.css";
import LayoutShell from "@/components/layout-shell";
import { AppProvider } from "@/components/app-provider";
import { brand, getSiteUrl } from "@/lib/brand";

export const metadata: Metadata = {
  title: { default: `${brand.name} — ${brand.slogan.kk}`, template: `%s · ${brand.name}` },
  description: brand.description.kk,
  metadataBase: getSiteUrl(),
  robots: { index: false, follow: false },
  ...(getSiteUrl() ? { alternates: { canonical: "/" } } : {}),
  icons: { icon: "/icon.svg", shortcut: "/icon.svg" },
  openGraph: { title: brand.name, description: brand.description.kk, type: "website", locale: "kk_KZ", siteName: brand.name },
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
