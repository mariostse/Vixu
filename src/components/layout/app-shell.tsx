"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Plus,
  LogOut,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { signOut } from "@/actions/auth";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/new", label: "New Scrape", icon: Plus },
];

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect width="24" height="24" rx="7" className="fill-primary" />
      <path
        d="M12 5.5 8 10.5h3v8l4-5.5h-3v-8Z"
        fill="#ffffff"
      />
    </svg>
  );
}

export function AppShell({
  children,
  userInitials,
  isAnonymous = false,
}: {
  children: React.ReactNode;
  userInitials: string;
  /** True when the session is Supabase anonymous (try now); show save-work CTA. */
  isAnonymous?: boolean;
}) {
  const pathname = usePathname();

  return (
    <div className="bg-background text-foreground min-h-screen">
      <header className="sticky top-0 z-50 px-3 pt-2 sm:px-4">
        <div className="border-sidebar-border/80 bg-[color:var(--color-sidebar)]/95 text-sidebar-foreground supports-[backdrop-filter]:bg-[color:var(--color-sidebar)]/85 mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-full border px-2.5 py-1.5 shadow-[var(--shadow-md)] backdrop-blur-md">
          <Link
            href="/"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium outline-none transition-[background-color,color,transform] duration-150 text-sidebar-foreground/80 hover:-translate-y-0.5 hover:bg-white/20 hover:text-sidebar-foreground active:translate-y-0 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            aria-label="Vixu home"
          >
            <LogoMark className="size-5 shrink-0" />
            <span className="font-heading hidden font-semibold tracking-tight sm:inline">
              Vixu
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex min-w-0 shrink-0 justify-center gap-1"
          >
            {nav.map(({ href, label, icon: Icon }) => {
              const active =
                href === "/dashboard"
                  ? pathname === href ||
                    pathname === "/" ||
                    pathname.startsWith("/projects")
                  : pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "inline-flex h-8 min-w-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,color,box-shadow,transform] duration-150 sm:px-4",
                    "text-sidebar-foreground/80 hover:-translate-y-0.5 hover:bg-white/20 hover:text-sidebar-foreground active:translate-y-0 active:scale-[0.97]",
                    "focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none",
                    active &&
                      "bg-sidebar-primary text-sidebar-primary-foreground shadow-[var(--shadow-sm)] hover:bg-[color:var(--color-primary-hover)] hover:text-sidebar-primary-foreground",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" strokeWidth={1.8} aria-hidden />
                  <span className="truncate">{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5">
            {isAnonymous ? (
              <Link
                href="/signup?intent=save"
                className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 text-sidebar-foreground/80 hover:-translate-y-0.5 hover:bg-white/20 hover:text-sidebar-foreground active:translate-y-0 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none"
              >
                Save your work
              </Link>
            ) : null}
            <div className="flex shrink-0 items-center gap-1.5" title={userInitials}>
              <div
                className="border-sidebar-primary/50 bg-white/10 flex size-7 items-center justify-center rounded-full border text-[9px] font-semibold tracking-wide"
                aria-hidden
              >
                {userInitials.slice(0, 2)}
              </div>
              <form action={signOut}>
                <Button
                  type="submit"
                  variant="ghost"
                  size="icon-sm"
                  title={isAnonymous ? "End session" : "Sign out"}
                  className="size-7 text-sidebar-foreground/80 transition-[background-color,color,transform] duration-150 hover:-translate-y-0.5 hover:bg-white/20 hover:text-sidebar-foreground active:translate-y-0 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-sidebar-ring"
                >
                  <LogOut className="size-3.5" strokeWidth={1.5} />
                </Button>
              </form>
            </div>
          </div>
        </div>
      </header>

      <main className="px-4 py-6 md:px-8 md:py-8">
        <div key={pathname} className="app-route-transition mx-auto max-w-6xl">
          {children}
        </div>
      </main>
    </div>
  );
}
