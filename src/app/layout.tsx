import type { Metadata } from "next";
import "./globals.css";
import LayoutShell from "@/components/layout-shell";
import { AppProvider } from "@/components/app-provider";
import { brand } from "@/config/brand";

export const metadata: Metadata = {
  title: brand.seoTitle,
  description: brand.descriptionKk,
  openGraph: {
    title: brand.seoTitle,
    description: brand.descriptionKk,
    siteName: brand.name,
    type: "website",
  },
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