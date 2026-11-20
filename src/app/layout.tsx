import type { Metadata } from "next";
import { Onest } from "next/font/google";
import "./globals.css";
import LayoutShell from "@/components/layout-shell";
import { AppProvider } from "@/components/app-provider";
import {
  BRAND_NAME,
  BRAND_TAGLINE_KZ,
  BRAND_DESCRIPTION_KZ,
  SITE_URL,
} from "@/config/brand";

export const metadata: Metadata = {
  ...(SITE_URL ? { metadataBase: new URL(SITE_URL) } : {}),
  title: {
    default: `${BRAND_NAME} — ${BRAND_TAGLINE_KZ}`,
    template: `%s | ${BRAND_NAME}`,
  },
  description: BRAND_DESCRIPTION_KZ,
  applicationName: BRAND_NAME,
  ...(SITE_URL ? { alternates: { canonical: "/" } } : {}),
  openGraph: {
    title: `${BRAND_NAME} — ${BRAND_TAGLINE_KZ}`,
    description: BRAND_DESCRIPTION_KZ,
    siteName: BRAND_NAME,
    locale: "kk_KZ",
    alternateLocale: ["ru_RU"],
    type: "website",
    ...(SITE_URL ? { url: SITE_URL } : {}),
  },
  twitter: {
    card: "summary",
    title: `${BRAND_NAME} — ${BRAND_TAGLINE_KZ}`,
    description: BRAND_DESCRIPTION_KZ,
    site: BRAND_NAME,
  },
};

const onest = Onest({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-onest",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="kk" className={onest.variable} data-scroll-behavior="smooth">
      <body>
        <AppProvider>
          <LayoutShell>{children}</LayoutShell>
        </AppProvider>
      </body>
    </html>
  );
}