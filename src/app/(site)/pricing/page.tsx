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
      <p className="text-muted-foreground text-xs font-medium tracking-[0.2em] uppercase">
        Free access
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">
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
            className="border-border bg-[color:var(--color-surface-2)] rounded-xl border p-4 text-sm font-medium"
          >
            {item}
          </li>
        ))}
      </ul>
      <Link href="/signup" className={cn(buttonVariants(), "mt-8 inline-flex")}>
        Start free
      </Link>
    </div>
  );
}
