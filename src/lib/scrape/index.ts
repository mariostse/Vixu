import { FirecrawlScraper } from "@/lib/scrape/firecrawl";
import { JinaScraper } from "@/lib/scrape/jina-scraper";
import { SimpleFetchScraper } from "@/lib/scrape/simple-fetch-scraper";
import type { Scraper } from "@/lib/scrape/types";
import { env } from "@/lib/env";

export function getScraper(): Scraper {
  return new JinaScraper();
}

/** Spec order: Firecrawl → Jina → simple fetch. */
export async function scrapeWithFallback(url: string) {
  if (env.firecrawlApiKey()) {
    try {
      return await new FirecrawlScraper().scrape(url);
    } catch {
      /* fall through */
    }
  }
  try {
    return await new JinaScraper().scrape(url);
  } catch {
    return await new SimpleFetchScraper().scrape(url);
  }
}

export type { ScrapeResult, Scraper } from "@/lib/scrape/types";
