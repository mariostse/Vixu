"use client";

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function VerifyPage() {
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Check your email</CardTitle>
        <CardDescription>
          We sent a magic link or confirmation link if your project requires it.
          You can close this tab after signing in from email.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Link href="/login" className="text-link text-sm font-medium underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </CardContent>
    </Card>
  );
}
