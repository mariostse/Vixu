import Firecrawl from "@mendable/firecrawl-js";
import type { ScrapeResult, Scraper } from "@/lib/scrape/types";
import { env } from "@/lib/env";

function extractPrices(text: string): string[] {
  const re = /\$[\d,]+(?:\.\d{2})?|€[\d,]+(?:\.\d{2})?|£[\d,]+(?:\.\d{2})?/g;
  return [...new Set(text.match(re) ?? [])].slice(0, 8);
}

/**
 * Firecrawl v2 — primary scraper per technical spec.
 */
export class FirecrawlScraper implements Scraper {
  async scrape(url: string): Promise<ScrapeResult> {
    const key = env.firecrawlApiKey();
    if (!key) {
      throw new Error("FIRECRAWL_API_KEY is not set");
    }

    const client = new Firecrawl({ apiKey: key });
    const doc = await client.scrape(url, {
      /** `html` widens srcset / og:image mining in `mergeListingImageCandidates` (same request). */
      formats: ["markdown", "links", "html"],
      onlyMainContent: true,
    });

    const markdown = doc.markdown ?? "";
    const title = doc.metadata?.title ?? "";
    const metaDescription =
      (doc.metadata?.description as string | undefined) ?? "";
    const fromImages = doc.images ?? [];
    const links = doc.links ?? [];
    const fromLinks = links
      .filter((l) => /\.(png|jpe?g|webp|gif)(\?|$)/i.test(l))
      .slice(0, 40);
    const imageUrls =
      fromImages.length > 0
        ? fromImages.slice(0, 40)
        : fromLinks.length > 0
          ? fromLinks
          : extractImageUrlsFromMarkdown(markdown);

    const html = doc.html ?? "";
    return {
      url,
      title,
      metaDescription,
      visibleText: markdown,
      rawMarkdown: markdown,
      rawHtml: html ? html.slice(0, 450_000) : undefined,
      imageUrls,
      priceCandidates: extractPrices(markdown),
      bulletPoints: extractBullets(markdown),
      provider: "firecrawl",
    };
  }
}

function extractImageUrlsFromMarkdown(md: string): string[] {
  const re = /!\[[^\]]*\]\((https?:[^)]+)\)/g;
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(md)) !== null) {
    out.push(m[1]);
  }
  return out.slice(0, 40);
}

function extractBullets(text: string): string[] {
  const lines = text
    .split(/\n+/)
    .map((l) => l.replace(/^[-*•]\s*/, "").trim());
  return lines.filter((l) => l.length > 8 && l.length < 200).slice(0, 20);
}
