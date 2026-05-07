import { rankAbsoluteImageUrls } from "@/lib/images/rank-product-image-urls";

/**
 * Resolve scraped product image URLs to absolute HTTPS URLs and fetch them
 * server-side (e.g. for sharp composites). Many storefront CDNs require a
 * browser-like User-Agent and often a Referer matching the product page.
 */

export function resolveAbsoluteProductImageUrl(
  raw: string | null | undefined,
  productPageUrl: string | null | undefined,
): string | null {
  if (raw == null || typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s) return null;
  if (s.startsWith("data:")) return s;

  if (s.startsWith("//")) {
    try {
      return new URL(`https:${s}`).href;
    } catch {
      return null;
    }
  }

  if (s.startsWith("http://") || s.startsWith("https://")) {
    try {
      return new URL(s).href;
    } catch {
      return null;
    }
  }

  if (productPageUrl) {
    try {
      return new URL(s, productPageUrl).href;
    } catch {
      return null;
    }
  }

  return null;
}

/** Returns first URL that resolves to an absolute fetchable string (skips data: here). */
export function orderedAbsoluteImageUrls(
  candidates: (string | null | undefined)[],
  productPageUrl: string | null | undefined,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    const u = resolveAbsoluteProductImageUrl(c, productPageUrl);
    if (!u || u.startsWith("data:")) continue;
    if (seen.has(u)) continue;
    seen.add(u);
    out.push(u);
  }
  return out;
}

/** Deduplicated absolute URLs, ordered by product-likeness (see `rank-product-image-urls`). */
export function orderedRankedAbsoluteImageUrls(
  candidates: (string | null | undefined)[],
  productPageUrl: string | null | undefined,
): string[] {
  const base = orderedAbsoluteImageUrls(candidates, productPageUrl);
  return rankAbsoluteImageUrls(base);
}

/** Cyclic shift so index `offset` becomes first (primary hero in composite URL loop). */
export function rotateAbsoluteImageUrlOrder(urls: string[], offset: number): string[] {
  if (!urls.length) return urls;
  const k = ((offset % urls.length) + urls.length) % urls.length;
  return [...urls.slice(k), ...urls.slice(0, k)];
}
