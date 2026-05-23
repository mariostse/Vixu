import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Free Product Photo Extractor",
  description:
    "Vixu is free to use. Paste a product URL, extract listing photos, and download them to reuse anywhere.",
  alternates: {
    canonical: "/pricing",
  },
};

const included = [
  "Create projects from product URLs",
  "Extract product photos from listing pages",
  "Review and pick the images you want to keep",
  "Download photos to reuse in your shop, ads, or design tools",
];

export default function FreeAccessPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <span className="pr-eyebrow">Free access</span>
      <h1 className="font-heading mt-6 text-4xl font-semibold tracking-tight text-balance">
        Vixu is free to use.
      </h1>
      <p className="text-muted-foreground mt-4 text-lg leading-relaxed">
        Create an account, paste a product URL, save listing photos, and
        download them without a paid plan.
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
