import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CheckCircle2, Images, Sparkles, WandSparkles } from "lucide-react";
import { JsonLd } from "@/components/seo/json-ld";
import { LogoMark } from "@/components/layout/app-shell";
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
      <header className="sticky top-0 z-50 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="font-heading text-foreground flex items-center gap-2 text-base font-semibold tracking-tight"
          >
            <LogoMark className="size-7" />
            Vixu
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              Sign in
            </Link>
            <Link
              href="/signup?intent=save"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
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
        <section className="mx-auto grid max-w-6xl gap-14 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-16">
          <div className="space-y-8">
            <span className="pr-eyebrow">{SITE_TAGLINE}</span>
            <div className="space-y-6">
              <h1 className="font-heading text-foreground max-w-xl text-4xl leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-[3.25rem]">
                Product visuals that sell at first sight
              </h1>
              <p className="text-muted-foreground max-w-xl text-lg leading-relaxed sm:text-xl">
                Paste a product URL and get listing-ready ad creatives, social posts,
                and marketplace images — structured copy and consistent styling, in
                minutes.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/enter"
                className={cn(buttonVariants({ size: "lg" }), "h-12 px-8 text-base")}
              >
                Start creating for free
              </Link>
              <Link
                href="/docs/pipeline"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-12 px-8 text-base",
                )}
              >
                See how it works
              </Link>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-4 rounded-[2rem] bg-primary/25 blur-3xl" aria-hidden />
            <div className="border-border relative rounded-3xl border bg-card p-2 shadow-[var(--shadow-lg)]">
              <div className="rounded-[1.35rem] bg-muted/50 p-5 sm:p-6">
                <div className="mb-5 flex items-center gap-2 text-sm font-semibold">
                  <WandSparkles className="text-foreground size-4" aria-hidden />
                  Product URL workflow
                </div>
                <div className="space-y-3">
                  {howItWorks.map((step, i) => (
                    <div
                      key={step.title}
                      className="rounded-2xl border border-border bg-background p-4 shadow-[var(--shadow-sm)]"
                    >
                      <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                        Step {i + 1}
                      </p>
                      <h2 className="font-heading mt-1 text-base font-semibold">
                        {step.title}
                      </h2>
                      <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                        {step.body}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="pr-section-muted border-y border-border">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-3">
            <div className="pr-card space-y-3 !p-5">
              <Images className="text-foreground size-6" aria-hidden />
              <h2 className="font-heading text-xl font-semibold tracking-tight">
                Built for ecommerce visuals
              </h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Generate creative variations from real listing data instead of
                starting from a blank canvas.
              </p>
            </div>
            <div className="pr-card space-y-3 !p-5">
              <Sparkles className="text-foreground size-6" aria-hidden />
              <h2 className="font-heading text-xl font-semibold tracking-tight">
                Structured copy and layouts
              </h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Product names, claims, benefits, and image choices feed into
                consistent static composites.
              </p>
            </div>
            <div className="pr-card space-y-3 !p-5">
              <CheckCircle2 className="text-foreground size-6" aria-hidden />
              <h2 className="font-heading text-xl font-semibold tracking-tight">
                Export-ready output
              </h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Download individual creative files or package generated assets into
                a ZIP for handoff.
              </p>
            </div>
          </div>
        </section>

        <section className="pr-section-ink">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl space-y-4">
              <h2 className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                From photo to profit — visuals that actually convert
              </h2>
              <p className="text-white/75 text-lg leading-relaxed">
                Turn one product page into paid social, organic posts, and marketplace
                assets without rebuilding the listing by hand.
              </p>
            </div>
            <Link
              href="/enter"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-12 shrink-0 px-8 text-base",
              )}
            >
              Start creating for free
            </Link>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-20">
          <div>
            <p className="text-muted-foreground text-xs font-semibold tracking-[0.2em] uppercase">
              Use cases
            </p>
            <h2 className="font-heading mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              Create product marketing visuals without rebuilding the listing.
            </h2>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {useCases.map((item) => (
              <li
                key={item}
                className="rounded-2xl border border-border bg-muted/60 px-4 py-4 text-sm font-semibold"
              >
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="pr-section-muted border-t border-border">
          <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
            <h2 className="font-heading text-center text-3xl font-semibold tracking-tight sm:text-4xl">
              Frequently asked questions
            </h2>
            <div className="mt-10 space-y-4">
              {faqs.map((faq) => (
                <div
                  key={faq.question}
                  className="rounded-2xl border border-border bg-background p-6 shadow-[var(--shadow-sm)]"
                >
                  <h3 className="font-heading text-base font-semibold">{faq.question}</h3>
                  <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-background">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 py-16 text-center sm:px-6">
            <h2 className="font-heading max-w-lg text-3xl font-semibold tracking-tight text-balance">
              Ready to turn your next listing into creatives?
            </h2>
            <Link
              href="/enter"
              className={cn(buttonVariants({ size: "lg" }), "h-12 px-10 text-base")}
            >
              Start creating for free
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}

