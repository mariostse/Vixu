import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Sparkles } from "lucide-react";

export default function SiteHomePage() {
  return (
    <>
      <header className="border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <Sparkles className="size-4" />
            URL2Creative
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              Sign in
            </Link>
            <Link href="/signup" className={cn(buttonVariants({ size: "sm" }))}>
              Get started
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto flex max-w-3xl flex-1 flex-col justify-center gap-8 px-4 py-20">
        <p className="text-muted-foreground text-sm font-medium tracking-wide uppercase">
          Product URL to marketing visuals
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Paste a product URL. Get ad creatives, social posts, and listing
          images in minutes.
        </h1>
        <p className="text-muted-foreground max-w-2xl text-lg leading-relaxed">
          Turn one product page into export-ready static visuals for paid ads,
          organic social, and marketplaces—with structured copy and consistent
          brand styling.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/signup" className={cn(buttonVariants({ size: "lg" }))}>
            Start free
          </Link>
          <Link
            href="/dashboard"
            className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
          >
            Open app
          </Link>
        </div>
      </main>
    </>
  );
}
