import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Free Product Visual Generator",
  description:
    "Vixu is free to use. Paste a product URL, generate marketing visuals, and export static creative assets.",
  alternates: {
    canonical: "/pricing",
  },
};

const included = [
  "Create projects from product URLs",
  "Extract structured product copy and image candidates",
  "Generate static visuals for ads, social, and marketplaces",
  "Download individual PNGs or export a ZIP",
];

export default function FreeAccessPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <span className="pr-eyebrow">Free access</span>
      <h1 className="font-heading mt-6 text-4xl font-semibold tracking-tight text-balance">
        Vixu is free to use.
      </h1>
      <p className="text-muted-foreground mt-4 text-lg leading-relaxed">
        Create an account, paste a product URL, generate marketing visuals, and
        export your assets without a paid plan.
      </p>
      <ul className="mt-8 grid gap-3">
        {included.map((item) => (
          <li
            key={item}
            className="rounded-2xl border border-border bg-muted/60 p-4 text-sm font-semibold"
          >
            {item}
          </li>
        ))}
      </ul>
      <Link
        href="/enter"
        className={cn(buttonVariants({ size: "lg" }), "mt-8 inline-flex h-12 px-8")}
      >
        Start creating for free
      </Link>
    </div>
  );
}
