import { fetchUrlWithSafeRedirects } from "@/lib/security/safe-server-fetch-url";

/**
 * Fetch raw HTML for typography/CSS mining when the scraper did not retain HTML
 * (e.g. Jina JSON / Firecrawl markdown-only).
 */
export async function fetchListingHtml(pageUrl: string): Promise<string | null> {
  try {
    const res = await fetchUrlWithSafeRedirects(pageUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const t = await res.text();
    return t.length ? t.slice(0, 1_200_000) : null;
  } catch {
    return null;
  }
}
