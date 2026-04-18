import { FirecrawlScraper } from "@/lib/scrape/firecrawl";
import { mergeListingImageCandidates } from "@/lib/scrape/extract-listing-images";
import { JinaScraper } from "@/lib/scrape/jina-scraper";
import { SimpleFetchScraper } from "@/lib/scrape/simple-fetch-scraper";
import type { ScrapeResult, Scraper } from "@/lib/scrape/types";
import { env } from "@/lib/env";

function augmentScrapeImages(result: ScrapeResult): ScrapeResult {
  result.imageUrls = mergeListingImageCandidates({
    existing: result.imageUrls,
    html: result.rawHtml ?? null,
    markdown: result.rawMarkdown ?? result.visibleText ?? null,
  });
  return result;
}

export function getScraper(): Scraper {
  return new JinaScraper();
}

/** Spec order: Firecrawl → Jina → simple fetch. */
export async function scrapeWithFallback(url: string) {
  if (env.firecrawlApiKey()) {
    try {
      return augmentScrapeImages(await new FirecrawlScraper().scrape(url));
    } catch {
      /* fall through */
    }
  }
  try {
    return augmentScrapeImages(await new JinaScraper().scrape(url));
  } catch {
    return augmentScrapeImages(await new SimpleFetchScraper().scrape(url));
  }
}

export type { ScrapeResult, Scraper } from "@/lib/scrape/types";
