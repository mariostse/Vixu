import type { ScrapeResult, Scraper } from "@/lib/scrape/types";

/**
 * Jina Reader API — returns article-like markdown + metadata.
 * https://jina.ai/reader
 */
export class JinaScraper implements Scraper {
  async scrape(url: string): Promise<ScrapeResult> {
    const key = process.env.JINA_API_KEY;
    const endpoint = `https://r.jina.ai/${encodeURIComponent(url)}`;
    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (key) {
      headers.Authorization = `Bearer ${key}`;
    }

    const res = await fetch(endpoint, { headers, next: { revalidate: 0 } });
    if (!res.ok) {
      throw new Error(`Jina Reader failed: ${res.status} ${res.statusText}`);
    }

    const ct = res.headers.get("content-type") ?? "";

    let title = "";
    let metaDescription = "";
    let visibleText = "";
    const imageUrls: string[] = [];

    if (ct.includes("application/json")) {
      const data = (await res.json()) as {
        data?: {
          title?: string;
          description?: string;
          content?: string;
          images?: Record<string, unknown>;
        };
      };
      title = data.data?.title ?? "";
      metaDescription = data.data?.description ?? "";
      visibleText = data.data?.content ?? "";
      const rawImages = data.data?.images;
      if (rawImages && typeof rawImages === "object") {
        for (const v of Object.values(rawImages)) {
          if (typeof v === "string" && v.startsWith("http")) imageUrls.push(v);
        }
      }
    } else {
      visibleText = await res.text();
    }

    return {
      url,
      title,
      metaDescription,
      visibleText,
      rawMarkdown: visibleText,
      imageUrls,
      priceCandidates: extractPrices(visibleText),
      bulletPoints: extractBullets(visibleText),
      provider: "jina",
    };
  }
}

function extractPrices(text: string): string[] {
  const re = /\$[\d,]+(?:\.\d{2})?|€[\d,]+(?:\.\d{2})?|£[\d,]+(?:\.\d{2})?/g;
  return [...new Set(text.match(re) ?? [])].slice(0, 8);
}

function extractBullets(text: string): string[] {
  const lines = text.split(/\n+/).map((l) => l.replace(/^[-*•]\s*/, "").trim());
  return lines.filter((l) => l.length > 8 && l.length < 200).slice(0, 20);
}
