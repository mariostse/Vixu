import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Pricing</h1>
      <p className="text-muted-foreground mt-4 text-lg">
        MVP pricing will be announced. For now the app runs on your own API keys
        (Supabase, OpenAI, optional Firecrawl, fal.ai).
      </p>
      <Link href="/dashboard" className={cn(buttonVariants(), "mt-8 inline-flex")}>
        Go to app
      </Link>
    </div>
  );
}
