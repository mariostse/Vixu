"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Plus,
  Palette,
  FolderKanban,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { signOut } from "@/actions/auth";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "All projects", icon: FolderKanban },
  { href: "/new", label: "New project", icon: Plus },
  { href: "/settings/brand-kit", label: "Brand kit", icon: Palette },
];

function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        d="M12 4L6 10h4v10l4-6h-4V4z"
        fill="currentColor"
        className="text-primary"
      />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="bg-background flex min-h-screen">
      <aside
        aria-label="Sidebar navigation"
        className="bg-sidebar text-sidebar-foreground hidden w-[220px] shrink-0 flex-col border-r border-[color:var(--color-divider)] md:flex"
      >
        <div className="flex h-[52px] items-center gap-2 border-b border-[color:var(--color-divider)] px-4">
          <LogoMark className="size-7 shrink-0" />
          <span className="font-heading text-primary text-base font-medium tracking-tight">
            Vixu
          </span>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {nav.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/dashboard"
                ? pathname === href || pathname === "/"
                : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex h-9 min-h-9 items-center gap-2 rounded-[var(--radius-sm)] px-2 text-sm transition-colors",
                  "text-muted-foreground hover:bg-[color:var(--color-surface-hover)] hover:text-foreground",
                  active &&
                    "bg-[color:var(--color-primary-highlight)] text-primary font-medium",
                )}
                style={{ transitionDuration: "var(--transition-interactive)" }}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-[color:var(--color-divider)] p-3">
          <form action={signOut}>
            <Button
              type="submit"
              variant="outline"
              className="w-full min-h-9 border-[color:var(--color-border)] bg-transparent text-muted-foreground hover:bg-[color:var(--color-surface-hover)] hover:text-foreground"
              size="sm"
            >
              Sign out
            </Button>
          </form>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-sidebar flex h-[52px] items-center justify-between border-b border-[color:var(--color-divider)] px-4 md:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <LogoMark className="size-6" />
            <span className="font-heading text-primary text-sm font-medium">
              Vixu
            </span>
          </div>
          <div className="ml-auto" />
        </header>
        <main className="bg-background flex-1 overflow-y-auto p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
