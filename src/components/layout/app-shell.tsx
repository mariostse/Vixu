"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Plus,
  FolderKanban,
  LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { signOut } from "@/actions/auth";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "All projects", icon: FolderKanban },
  { href: "/new", label: "New project", icon: Plus },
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
        className="text-sidebar-primary"
      />
    </svg>
  );
}

export function AppShell({
  children,
  userInitials,
}: {
  children: React.ReactNode;
  userInitials: string;
}) {
  const pathname = usePathname();

  return (
    <div className="bg-background text-foreground flex min-h-screen">
      <aside
        aria-label="Primary navigation"
        className="bg-sidebar text-sidebar-foreground hidden w-[72px] shrink-0 flex-col items-center border-r border-white/10 py-4 md:flex"
      >
        <nav className="flex flex-1 flex-col items-center gap-2 pt-1">
          {nav.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/dashboard"
                ? pathname === href || pathname === "/"
                : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                title={label}
                className={cn(
                  "flex size-11 items-center justify-center rounded-2xl transition-colors",
                  "text-zinc-400 hover:bg-sidebar-primary/15 hover:text-sidebar-primary",
                  "focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none",
                  active &&
                    "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm",
                )}
                style={{ transitionDuration: "var(--transition-interactive)" }}
              >
                <Icon className="size-[1.35rem] shrink-0" strokeWidth={1.5} aria-hidden />
              </Link>
            );
          })}
        </nav>

        <div
          className="mt-auto flex flex-col items-center gap-3 pt-4"
          title={userInitials}
        >
          <div
            className="flex size-9 items-center justify-center rounded-full border-2 border-sidebar-primary/70 bg-sidebar-accent text-[10px] font-semibold tracking-wide text-sidebar-foreground"
            aria-hidden
          >
            {userInitials.slice(0, 2)}
          </div>
          <form action={signOut}>
            <Button
              type="submit"
              variant="ghost"
              size="icon-sm"
              title="Sign out"
              className="text-zinc-500 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="size-4" strokeWidth={1.5} />
            </Button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-background/80 supports-[backdrop-filter]:bg-background/60 flex h-14 items-center justify-between gap-4 border-b border-primary/35 px-4 backdrop-blur-md md:px-8">
          <div className="flex items-center gap-2 md:hidden">
            <LogoMark className="size-6 shrink-0" />
            <span className="font-heading text-foreground text-sm font-semibold tracking-tight">
              Vixu
            </span>
          </div>
          <div className="hidden md:block" />
          <div className="ml-auto md:ml-0" />
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
