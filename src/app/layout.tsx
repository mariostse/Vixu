import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { SessionTracker } from "@/components/analytics/SessionTracker";
import { cn } from "@/lib/utils";
import "./globals.css";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import { Providers } from "./providers";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
  getSiteUrl,
} from "@/lib/seo/site";

/** Inter — closest web alternative to Photoroom’s TT Interphases Pro */
const sans = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  applicationName: SITE_NAME,
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "extract product images from URL",
    "save listing photos",
    "ecommerce product image scraper",
    "marketplace listing images download",
    "product photo extractor",
  ],
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: SITE_NAME,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    url: "/",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} — ${SITE_TAGLINE}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: ["/twitter-image"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn(sans.variable)} suppressHydrationWarning>
      <body
        className={cn(
          sans.className,
          "min-h-screen bg-background font-sans text-foreground antialiased",
        )}
      >
        <GoogleAnalytics />
        <SessionTracker />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
