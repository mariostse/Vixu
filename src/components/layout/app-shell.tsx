import Link from "next/link";
import {
  Sparkles,
  LayoutDashboard,
  Plus,
  Palette,
  FolderKanban,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { signOut } from "@/actions/auth";
import { ThemeToggle } from "@/components/layout/theme-toggle";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "All projects", icon: FolderKanban },
  { href: "/new", label: "New project", icon: Plus },
  { href: "/settings/brand-kit", label: "Brand kit", icon: Palette },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-background flex min-h-screen">
      <aside className="border-border hidden w-56 shrink-0 flex-col border-r md:flex">
        <div className="flex h-14 items-center gap-2 border-b px-4 text-sm font-semibold tracking-tight">
          <Sparkles className="size-4" />
          URL2Creative
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "w-full justify-start gap-2",
              )}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="border-t p-3">
          <form action={signOut}>
            <Button
              type="submit"
              variant="outline"
              className="w-full"
              size="sm"
            >
              Sign out
            </Button>
          </form>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-border flex h-14 items-center justify-between border-b px-4 md:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <Sparkles className="size-4" />
            <span className="text-sm font-semibold">URL2Creative</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
