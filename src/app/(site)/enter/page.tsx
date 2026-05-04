"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { SUPABASE_ENV_USER_MESSAGE } from "@/lib/supabase/config";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import { isAnonymousUser } from "@/lib/auth/anonymous";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function anonymousDisabledMessage(raw: string): string | null {
  const t = raw.toLowerCase();
  if (t.includes("anonymous sign-ins are disabled")) return raw;
  return null;
}

export default function EnterPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      const supabase = tryCreateBrowserClient();
      if (!supabase) {
        setError(SUPABASE_ENV_USER_MESSAGE);
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (cancelled) return;

      if (user && !isAnonymousUser(user)) {
        router.replace("/dashboard");
        return;
      }

      if (user && isAnonymousUser(user)) {
        router.replace("/new");
        return;
      }

      const { error: anonError } = await supabase.auth.signInAnonymously();
      if (cancelled) return;

      if (anonError) {
        setError(anonError.message);
        return;
      }

      router.replace("/new");
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="text-foreground flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4">
      {error ? (
        <>
          {anonymousDisabledMessage(error) ? (
            <div className="text-muted-foreground max-w-md space-y-3 text-left text-sm">
              <p className="text-foreground font-medium">Anonymous try is turned off in Supabase</p>
              <p>
                Enable it for this project:{" "}
                <span className="text-foreground font-medium">
                  Supabase Dashboard → Authentication → Providers → Anonymous
                </span>{" "}
                → turn <strong className="text-foreground">Anonymous</strong> on, then save.
              </p>
              <p className="text-xs opacity-90">Server message: {error}</p>
            </div>
          ) : (
            <p className="text-muted-foreground max-w-md text-center text-sm">{error}</p>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/login" className={cn(buttonVariants({ variant: "default" }))}>
              Sign in
            </Link>
            <Link href="/" className={cn(buttonVariants({ variant: "outline" }))}>
              Home
            </Link>
          </div>
        </>
      ) : (
        <>
          <Loader2 className="text-muted-foreground size-8 animate-spin" aria-hidden />
          <p className="text-muted-foreground text-sm">Starting your session…</p>
        </>
      )}
    </div>
  );
}
