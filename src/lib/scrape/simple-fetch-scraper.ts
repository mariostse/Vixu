import type { ScrapeResult, Scraper } from "@/lib/scrape/types";

/** Basic HTML fetch + naive regex extraction — fallback when Jina fails. */
export class SimpleFetchScraper implements Scraper {
  async scrape(url: string): Promise<ScrapeResult> {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; URL2Creative/1.0; +https://example.com)",
        Accept: "text/html",
      },
      next: { revalidate: 0 },
    });
    if (!res.ok) {
      throw new Error(`Fetch failed: ${res.status}`);
    }
    const rawHtml = await res.text();
    const titleMatch = rawHtml.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch?.[1]?.trim() ?? "";
    const descMatch = rawHtml.match(
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i,
    );
    const metaDescription = descMatch?.[1]?.trim() ?? "";
    const imgUrls = Array.from(
      rawHtml.matchAll(/<img[^>]+src=["']([^"']+)["']/gi),
    )
      .map((m) => m[1])
      .filter((u) => u.startsWith("http") || u.startsWith("//"))
      .map((u) => (u.startsWith("//") ? `https:${u}` : u))
      .slice(0, 40);

    const stripped = rawHtml
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ");
    const visibleText = stripped.replace(/\s+/g, " ").trim().slice(0, 50_000);

    const priceCandidates = [
      ...new Set(visibleText.match(/\$[\d,]+(?:\.\d{2})?/g) ?? []),
    ].slice(0, 8);

    return {
      url,
      title,
      metaDescription,
      visibleText,
      imageUrls: imgUrls,
      priceCandidates,
      bulletPoints: [],
      rawHtml: rawHtml.slice(0, 500_000),
      provider: "simple_fetch",
    };
  }
}
