"use client";

import { Toaster } from "@/components/ui/sonner";

/** Light tool UI: palette lives in globals.css @theme — no ThemeProvider. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster richColors position="top-center" />
    </>
  );
}
