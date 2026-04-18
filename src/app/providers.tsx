"use client";

import { Toaster } from "@/components/ui/sonner";

/** Dark-only app: theme class lives on <html> in root layout — no ThemeProvider (avoids class conflicts). */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster richColors position="top-center" />
    </>
  );
}
