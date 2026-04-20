import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { cn } from "@/lib/utils";
import "./globals.css";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import { Providers } from "./providers";

/** Geometric sans — Google alternative to Satoshi; used for all UI + “display” titles */
const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Vixu — marketing visuals from product URLs",
    template: "%s · Vixu",
  },
  description:
    "Paste a product URL and generate ad creatives, social posts, and listing images.",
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
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
