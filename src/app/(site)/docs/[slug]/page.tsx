import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const content: Record<
  string,
  {
    title: string;
    description: string;
    sections: { heading: string; body: string }[];
  }
> = {
  "getting-started": {
    title: "Getting started with Vixu",
    description:
      "Create a Vixu project from a product URL, review extracted product data, generate visuals, and export the finished assets.",
    sections: [
      {
        heading: "Start from a product page",
        body: "Paste an HTTPS product URL into Vixu. The app reads the page, extracts product copy, and collects image candidates from the listing.",
      },
      {
        heading: "Review the extracted product data",
        body: "Before generating, check the product name, benefits, claims, price cues, and image candidates. This keeps the final visuals grounded in the real listing.",
      },
      {
        heading: "Generate and export",
        body: "Open Studio to generate static marketing visuals for social, paid ads, and marketplace use. Download a single PNG or export a ZIP of generated assets.",
      },
    ],
  },
  pipeline: {
    title: "Vixu pipeline overview",
    description:
      "Learn how Vixu moves from scrape to extract, Studio generation, and export-ready marketing visuals.",
    sections: [
      {
        heading: "Scrape",
        body: "Vixu fetches the product page and collects listing text, metadata, and product images that can be used downstream.",
      },
      {
        heading: "Extract",
        body: "The scraped content is converted into structured product data, including titles, benefits, claims, materials, colors, and image URLs.",
      },
      {
        heading: "Studio and generate",
        body: "Studio lets you choose listing photos, generate creative variants, preview outputs, and regenerate individual images when needed.",
      },
      {
        heading: "Export",
        body: "Generated visuals can be downloaded one at a time or packaged as a ZIP for handoff to ads, social, or marketplace workflows.",
      },
    ],
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = content[slug];
  if (!page) return {};

  return {
    title: page.title,
    description: page.description,
    alternates: {
      canonical: `/docs/${slug}`,
    },
  };
}

export function generateStaticParams() {
  return Object.keys(content).map((slug) => ({ slug }));
}

export default async function DocPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = content[slug];
  if (!page) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{page.title}</h1>
      <p className="text-muted-foreground mt-4 leading-relaxed">
        {page.description}
      </p>
      <div className="mt-10 space-y-6">
        {page.sections.map((section) => (
          <section key={section.heading} className="border-border rounded-xl border p-5">
            <h2 className="text-lg font-semibold">{section.heading}</h2>
            <p className="text-muted-foreground mt-2 leading-relaxed">
              {section.body}
            </p>
          </section>
        ))}
      </div>
      <Link href="/signup" className={cn(buttonVariants(), "mt-10 inline-flex")}>
        Start free
      </Link>
    </div>
  );
}
