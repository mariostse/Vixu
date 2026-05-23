"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Info } from "lucide-react";
import { SUPABASE_ENV_USER_MESSAGE } from "@/lib/supabase/config";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
import { isAnonymousUser } from "@/lib/auth/anonymous";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { linkAnonymousSession } from "@/actions/auth";
import { getAnonymousId } from "@/lib/analytics/anonymous-id";

function SignupFormFallback() {
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <Skeleton className="h-7 w-48" />
        <Skeleton className="mt-2 h-16 w-full" />
      </CardHeader>
      <CardContent className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </CardContent>
    </Card>
  );
}

function SignupForm() {
  const searchParams = useSearchParams();
  const intentSave = searchParams.get("intent") === "save";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [anonymousSession, setAnonymousSession] = useState(false);

  const showSaveInfo = intentSave || anonymousSession;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = tryCreateBrowserClient();
      if (!supabase) return;
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (cancelled) return;
      setAnonymousSession(isAnonymousUser(user));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const supabase = tryCreateBrowserClient();
    if (!supabase) {
      setLoading(false);
      toast.error(SUPABASE_ENV_USER_MESSAGE);
      return;
    }

    if (anonymousSession) {
      const { error } = await supabase.auth.updateUser({
        email,
        password,
      });
      setLoading(false);
      if (error) {
        toast.error(error.message);
        return;
      }
      
      // Link anonymous session to new user account
      const anonId = getAnonymousId();
      if (anonId) {
        await linkAnonymousSession(anonId);
      }
      
      toast.success(
        "Your work is saved on this account. Check your email if confirmation is required.",
      );
      window.location.href = "/dashboard";
      return;
    }

    const { data, error } = await supabase.auth.signUp({ email, password });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    
    // Link anonymous session to new user account
    if (data.user) {
      const anonId = getAnonymousId();
      if (anonId) {
        await linkAnonymousSession(anonId);
      }
    }
    
    toast.success("Check your email to verify your account.");
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>{anonymousSession ? "Save your work" : "Create account"}</CardTitle>
        <CardDescription>
          {anonymousSession
            ? "Add email and password to keep this session’s projects and exports."
            : "Start generating visuals from product URLs."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {showSaveInfo ? (
          <div
            className="border-border bg-muted/40 text-muted-foreground flex gap-3 rounded-lg border px-3 py-3 text-sm leading-relaxed"
            role="note"
          >
            <Info className="text-foreground mt-0.5 size-4 shrink-0 opacity-80" aria-hidden />
            <p className="text-foreground/90">
              You can create a <span className="font-medium">free account</span> to save your
              projects and come back to them later. Without an account, try sessions only last
              until you close the browser.
            </p>
          </div>
        ) : null}

        <form className="space-y-4" onSubmit={onSubmit}>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {anonymousSession ? "Save to account" : "Sign up"}
          </Button>
        </form>
        <p className="text-muted-foreground mt-6 text-center text-sm">
          <Link href="/enter" className="underline underline-offset-4">
            Try without saving
          </Link>
          {" · "}
          <Link href="/login" className="underline underline-offset-4">
            Already have an account?
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

/** `useSearchParams` needs a Suspense boundary for static prerender (e.g. Netlify). */
export default function SignupPage() {
  return (
    <Suspense fallback={<SignupFormFallback />}>
      <SignupForm />
    </Suspense>
  );
}
