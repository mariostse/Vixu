export interface ScrapeResult {
  url: string;
  title: string;
  metaDescription: string;
  visibleText: string;
  imageUrls: string[];
  priceCandidates: string[];
  bulletPoints: string[];
  rawHtml?: string;
  /** Firecrawl / Jina markdown */
  rawMarkdown?: string;
  provider?: "firecrawl" | "jina" | "simple_fetch" | "manual";
}

export interface Scraper {
  scrape(url: string): Promise<ScrapeResult>;
}
