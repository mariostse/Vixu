import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CheckCircle2, Images, Sparkles, WandSparkles } from "lucide-react";
import { JsonLd } from "@/components/seo/json-ld";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
  absoluteUrl,
} from "@/lib/seo/site";

export const metadata: Metadata = {
  title: "Generate Marketing Visuals From Product URLs",
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
};

const howItWorks = [
  {
    title: "Paste a product URL",
    body: "Start with an ecommerce or marketplace listing instead of rebuilding the product story by hand.",
  },
  {
    title: "Review product data and photos",
    body: "Vixu extracts structured product copy and ranks listing images so you can choose what goes into generation.",
  },
  {
    title: "Generate export-ready visuals",
    body: "Create static ad, social, and marketplace creatives, then download individual PNGs or a ZIP.",
  },
];

const useCases = [
  "Paid social ad creatives",
  "Organic social product posts",
  "Marketplace listing visuals",
  "Product launch variations",
];

const faqs = [
  {
    question: "What does Vixu generate?",
    answer:
      "Vixu generates static marketing visuals from product page data, including ad creatives, social posts, and marketplace-ready images.",
  },
  {
    question: "Is Vixu free?",
    answer:
      "Yes — Vixu is free to use, and you don't need an account to try it. If you want to save your work, you'll need an account (also free).",
  },
  {
    question: "Do I need design files?",
    answer:
      "No. Vixu starts from a product URL, extracts product data and image candidates, then renders PNG creatives from that source material.",
  },
];

export default function SiteHomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": absoluteUrl("/#organization"),
        name: SITE_NAME,
        url: absoluteUrl("/"),
      },
      {
        "@type": "WebSite",
        "@id": absoluteUrl("/#website"),
        name: SITE_NAME,
        url: absoluteUrl("/"),
        description: SITE_DESCRIPTION,
        publisher: { "@id": absoluteUrl("/#organization") },
      },
      {
        "@type": "SoftwareApplication",
        "@id": absoluteUrl("/#software"),
        name: SITE_NAME,
        applicationCategory: "DesignApplication",
        operatingSystem: "Web",
        url: absoluteUrl("/"),
        description: SITE_DESCRIPTION,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
      {
        "@type": "FAQPage",
        "@id": absoluteUrl("/#faq"),
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <header className="border-b border-[color:var(--color-divider)] bg-[color:var(--color-surface)]/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="font-heading text-foreground flex items-center gap-2 text-base font-medium tracking-tight">
            <Sparkles className="size-4" aria-hidden />
            Vixu
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              Sign in
            </Link>
            <Link
              href="/signup?intent=save"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              Save your work
            </Link>
            <Link href="/enter" className={cn(buttonVariants({ size: "sm" }))}>
              Get started
            </Link>
          </div>
        </div>
      </header>
      <main className="text-foreground flex-1">
        <section className="mx-auto grid max-w-6xl gap-12 px-4 py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div className="space-y-8">
            <p className="text-muted-foreground text-xs font-medium tracking-[0.2em] uppercase">
              {SITE_TAGLINE}
            </p>
            <div className="space-y-5">
              <h1 className="font-heading text-foreground text-4xl leading-tight tracking-tight text-balance sm:text-5xl">
                Paste a product URL. Get ad creatives, social posts, and listing
                images in minutes.
              </h1>
              <p className="text-muted-foreground max-w-2xl text-lg leading-relaxed">
                Turn one product page into export-ready static visuals for paid
                ads, organic social, and marketplaces, with structured copy and
                consistent brand styling.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/enter" className={cn(buttonVariants({ size: "lg" }))}>
                Start free
              </Link>
              <Link
                href="/docs/pipeline"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
              >
                See how it works
              </Link>
            </div>
          </div>
          <div className="border-border bg-muted/30 rounded-3xl border p-5 shadow-[var(--shadow-md)]">
            <div className="bg-background rounded-2xl border p-4">
              <div className="mb-4 flex items-center gap-2 text-sm font-medium">
                <WandSparkles className="text-primary size-4" aria-hidden />
                Product URL workflow
              </div>
              <div className="space-y-3">
                {howItWorks.map((step, i) => (
                  <div
                    key={step.title}
                    className="border-border/80 bg-[color:var(--color-surface-2)] rounded-xl border p-4"
                  >
                    <p className="text-muted-foreground text-xs font-medium">
                      Step {i + 1}
                    </p>
                    <h2 className="mt-1 text-sm font-semibold">{step.title}</h2>
                    <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                      {step.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-[color:var(--color-divider)] bg-[color:var(--color-surface-2)]">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-3">
            <div className="space-y-2">
              <Images className="text-primary size-5" aria-hidden />
              <h2 className="font-heading text-xl font-semibold">
                Built for ecommerce visuals
              </h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Generate creative variations from real listing data instead of
                starting from a blank canvas.
              </p>
            </div>
            <div className="space-y-2">
              <Sparkles className="text-primary size-5" aria-hidden />
              <h2 className="font-heading text-xl font-semibold">
                Structured copy and layouts
              </h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Product names, claims, benefits, and image choices feed into
                consistent static composites.
              </p>
            </div>
            <div className="space-y-2">
              <CheckCircle2 className="text-primary size-5" aria-hidden />
              <h2 className="font-heading text-xl font-semibold">
                Export-ready output
              </h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Download individual creative files or package generated assets
                into a ZIP for handoff.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-2">
          <div>
            <p className="text-muted-foreground text-xs font-medium tracking-[0.2em] uppercase">
              Use cases
            </p>
            <h2 className="font-heading mt-3 text-3xl font-semibold tracking-tight">
              Create product marketing visuals without rebuilding the listing.
            </h2>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {useCases.map((item) => (
              <li
                key={item}
                className="border-border bg-[color:var(--color-surface-2)] rounded-xl border p-4 text-sm font-medium"
              >
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-4xl px-4 pb-20">
          <h2 className="font-heading text-3xl font-semibold tracking-tight">
            Frequently asked questions
          </h2>
          <div className="mt-8 space-y-4">
            {faqs.map((faq) => (
              <div key={faq.question} className="border-border rounded-xl border p-5">
                <h3 className="font-medium">{faq.question}</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
