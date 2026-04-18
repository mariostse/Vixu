import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/app-shell";

function initialsFromUser(user: User | null): string {
  if (!user) return "?";
  const meta = user.user_metadata as { full_name?: string } | undefined;
  const name = typeof meta?.full_name === "string" ? meta.full_name.trim() : "";
  if (name.length > 0) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]![0]!}${parts[parts.length - 1]![0]!}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  const email = user.email?.trim();
  if (email && email.length >= 2) {
    return email.slice(0, 2).toUpperCase();
  }
  return "?";
}

/** App routes need Supabase + session; avoid static prerender without env (CI/build). */
export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md text-center text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Supabase is not configured</p>
          <p className="mt-2">
            Add{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{" "}
            and{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </code>{" "}
            to{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              .env.local
            </code>
            . See{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              .env.local.example
            </code>
            .
          </p>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <AppShell userInitials={initialsFromUser(user)}>{children}</AppShell>
  );
}
