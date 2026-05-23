"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SUPABASE_ENV_USER_MESSAGE } from "@/lib/supabase/config";
import { tryCreateBrowserClient } from "@/lib/supabase/client";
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
import { toast } from "sonner";
import { linkAnonymousSession } from "@/actions/auth";
import { getAnonymousId } from "@/lib/analytics/anonymous-id";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/dashboard";

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const supabase = tryCreateBrowserClient();
    if (!supabase) {
      setLoading(false);
      toast.error(SUPABASE_ENV_USER_MESSAGE);
      return;
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    
    // Link anonymous session to logged-in user
    if (data.user) {
      const anonId = getAnonymousId();
      if (anonId) {
        await linkAnonymousSession(anonId);
      }
    }
    
    window.location.href = next;
  }

  async function signUp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const supabase = tryCreateBrowserClient();
    if (!supabase) {
      setLoading(false);
      toast.error(SUPABASE_ENV_USER_MESSAGE);
      return;
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    
    // Link anonymous session to new user
    if (data.user) {
      const anonId = getAnonymousId();
      if (anonId) {
        await linkAnonymousSession(anonId);
      }
    }
    
    toast.success(
      "Check your email to confirm, or sign in if already registered.",
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>
          Vixu — paste a product URL, export marketing visuals.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={signIn}>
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
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" className="flex-1" disabled={loading}>
              Sign in
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              disabled={loading}
              onClick={signUp}
            >
              Create account
            </Button>
          </div>
        </form>
        <p className="text-muted-foreground mt-6 text-center text-sm">
          <Link href="/enter" className="underline underline-offset-4">
            Try without saving
          </Link>
          {" · "}
          <Link href="/signup" className="underline underline-offset-4">
            Dedicated signup
          </Link>
          {" · "}
          <Link href="/reset-password" className="underline underline-offset-4">
            Forgot password
          </Link>
          {" · "}
          <Link href="/" className="underline underline-offset-4">
            Home
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
