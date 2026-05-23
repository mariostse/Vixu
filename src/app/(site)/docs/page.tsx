import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Docs",
  description:
    "Learn how Vixu extracts product photos from listing URLs so you can review, select, and download them for reuse.",
  alternates: {
    canonical: "/docs",
  },
};

const pages = [
  {
    slug: "getting-started",
    title: "Getting started",
    description:
      "Create your first project from a product URL and save listing photos.",
  },
  {
    slug: "pipeline",
    title: "Pipeline overview",
    description:
      "Understand scrape, ranking, review, and download — from URL to saved photos.",
  },
];

export default function DocsIndexPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Documentation</h1>
      <p className="text-muted-foreground mt-4 leading-relaxed">
        Practical guides for saving product photos from listing URLs with Vixu.
      </p>
      <ul className="mt-8 space-y-4">
        {pages.map((p) => (
          <li key={p.slug} className="border-border rounded-xl border p-4">
            <Link
              href={`/docs/${p.slug}`}
              className="text-link font-medium underline-offset-4 hover:underline"
            >
              {p.title}
            </Link>
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
              {p.description}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
