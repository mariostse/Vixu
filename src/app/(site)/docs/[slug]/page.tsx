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
      "Create a Vixu project from a product URL, review the photos we found, and download the ones you want to reuse.",
    sections: [
      {
        heading: "Start from a product page",
        body: "Paste an HTTPS product URL into Vixu. The app reads the listing and collects product image candidates from the page.",
      },
      {
        heading: "Review the photos",
        body: "Check which images look like real product shots. Deselect logos, size charts, or anything you do not need before downloading.",
      },
      {
        heading: "Download and reuse",
        body: "Save the photos you want and use them in your shop, ads, Photoroom, Canva, or any other tool — Vixu does not resize or generate new creatives for you.",
      },
    ],
  },
  pipeline: {
    title: "Vixu pipeline overview",
    description:
      "How Vixu goes from a listing URL to saved product photos you can download and reuse.",
    sections: [
      {
        heading: "Scrape",
        body: "Vixu fetches the product page and collects listing text, metadata, and image URLs from the HTML — including galleries and structured data when the site exposes them.",
      },
      {
        heading: "Rank and filter",
        body: "Image candidates are scored and filtered to favour real product photos. Logos, icons, tiny thumbnails, and other non-product assets are deprioritised or dropped when possible.",
      },
      {
        heading: "Review and select",
        body: "You see the photos we found on the listing. Pick the ones you want to keep. Product copy from the page may also be shown for context, but the main output is the image set.",
      },
      {
        heading: "Download",
        body: "Download selected photos to your device. Use them anywhere you like — Vixu’s job is to get listing images off the page quickly, not to produce new aspect ratios or ad layouts.",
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
