"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ExternalLink,
  LayoutDashboard,
  Users,
} from "lucide-react";
import { LogoMark } from "@/components/layout/app-shell";
import { cn } from "@/lib/utils";

const adminNav = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/pipeline", label: "Pipeline Health", icon: Activity },
  { href: "/admin/photoroom", label: "Photoroom Referrals", icon: ExternalLink },
] as const;

function isNavActive(pathname: string, href: string): boolean {
  if (href === "/admin") {
    return pathname === "/admin" || pathname === "/admin/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function breadcrumbTrail(pathname: string): { label: string; href?: string }[] {
  const trail: { label: string; href?: string }[] = [
    { label: "Admin", href: "/admin" },
  ];

  if (pathname === "/admin" || pathname === "/admin/") {
    trail.push({ label: "Overview" });
    return trail;
  }

  if (pathname.startsWith("/admin/users/")) {
    trail.push({ label: "Users", href: "/admin/users" });
    trail.push({ label: "User" });
    return trail;
  }

  if (pathname === "/admin/users") {
    trail.push({ label: "Users" });
    return trail;
  }

  if (pathname === "/admin/pipeline") {
    trail.push({ label: "Pipeline Health" });
    return trail;
  }

  if (pathname.startsWith("/admin/photoroom")) {
    trail.push({ label: "Photoroom Referrals" });
    return trail;
  }

  const segments = pathname.replace(/\/$/, "").split("/").slice(2).filter(Boolean);
  if (segments.length > 0) {
    const raw = segments[segments.length - 1] ?? "";
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        raw,
      );
    const label = isUuid
      ? "User"
      : raw
          .replace(/[-_]/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());
    trail.push({ label });
    return trail;
  }

  trail.push({ label: "Admin" });
  return trail;
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";
  const isLoginOnly = pathname === "/admin/login";

  if (isLoginOnly) {
    return <>{children}</>;
  }

  const crumbs = breadcrumbTrail(pathname);

  return (
    <div className="bg-background text-foreground flex min-h-screen">
      <aside
        aria-label="Admin navigation"
        className="border-sidebar-border/80 bg-[color:var(--color-sidebar)] text-sidebar-foreground flex w-56 shrink-0 flex-col border-r px-3 py-6"
      >
        <Link
          href="/admin"
          className="mb-5 flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 outline-none transition-transform duration-150 hover:scale-[1.02] active:scale-95 focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <LogoMark className="size-5 shrink-0" />
          <span className="font-heading text-xs font-semibold tracking-tight">Admin</span>
        </Link>

        <nav aria-label="Admin sections" className="flex flex-col gap-1">
          {adminNav.map(({ href, label, icon: Icon }) => {
            const active = isNavActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "inline-flex h-8 min-w-0 w-full items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,color,box-shadow,transform] duration-150 sm:px-4",
                  "text-sidebar-foreground/70 hover:-translate-y-0.5 hover:bg-white/10 hover:text-sidebar-foreground active:translate-y-0 active:scale-[0.97]",
                  "focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none",
                  active &&
                    "bg-sidebar-primary text-sidebar-primary-foreground shadow-[var(--shadow-sm)] hover:bg-sidebar-primary hover:text-sidebar-primary-foreground",
                )}
              >
                <Icon className="size-3.5 shrink-0" strokeWidth={1.8} aria-hidden />
                <span className="truncate">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto border-sidebar-border/60 border-t pt-4">
          <Link
            href="/dashboard"
            className={cn(
              "text-sidebar-foreground/70 hover:text-sidebar-foreground inline-flex w-full items-center rounded-full px-3 py-2 text-xs font-medium transition-[color,transform] duration-150 hover:bg-white/10 active:scale-[0.98]",
              "focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none",
            )}
          >
            ← Back to app
          </Link>
        </div>
      </aside>

      <div className="min-w-0 flex-1 px-4 py-8 md:px-8">
        <nav
          aria-label="Breadcrumb"
          className="text-muted-foreground mb-6 flex flex-wrap items-center text-xs font-medium"
        >
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1;
            return (
              <Fragment key={`${c.label}-${i}`}>
                {i > 0 ? (
                  <span className="text-muted-foreground/50 px-1.5" aria-hidden>
                    /
                  </span>
                ) : null}
                {last ? (
                  <span className="text-foreground">{c.label}</span>
                ) : c.href ? (
                  <Link
                    href={c.href}
                    className="hover:text-foreground underline-offset-4 hover:underline"
                  >
                    {c.label}
                  </Link>
                ) : (
                  <span>{c.label}</span>
                )}
              </Fragment>
            );
          })}
        </nav>
        {children}
      </div>
    </div>
  );
}
