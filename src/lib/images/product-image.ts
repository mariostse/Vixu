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

export async function fetchRemoteImageBuffer(
  url: string,
  productPageUrl: string | null | undefined,
): Promise<ArrayBuffer | null> {
  let referer: string | undefined;
  let origin: string | undefined;
  try {
    // Some CDNs require the *exact* page URL as Referer, not just origin.
    if (productPageUrl) {
      const pu = new URL(productPageUrl);
      referer = pu.href;
      origin = `${pu.protocol}//${pu.host}`;
    }
  } catch {
    referer = undefined;
    origin = undefined;
  }

  let secFetchSite = "cross-site";
  try {
    const iu = new URL(url);
    if (productPageUrl && iu.host === new URL(productPageUrl).host) {
      secFetchSite = "same-origin";
    }
  } catch {
    /* ignore */
  }

  const headers: Record<string, string> = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Sec-Fetch-Dest": "image",
    "Sec-Fetch-Mode": "no-cors",
    "Sec-Fetch-Site": secFetchSite,
  };
  if (referer) headers.Referer = referer;
  if (origin) headers.Origin = origin;

  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers,
      cache: "no-store",
    });
    if (!res.ok) return null;
    /* Do not gate on Content-Type — some CDNs send application/octet-stream or wrong types. */
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

export async function firstFetchableImageBuffer(args: {
  imageCandidates: (string | null | undefined)[];
  productPageUrl: string | null | undefined;
}): Promise<{ url: string; bytes: Buffer } | null> {
  const urls = orderedRankedAbsoluteImageUrls(
    args.imageCandidates,
    args.productPageUrl,
  );
  for (const url of urls) {
    const ab = await fetchRemoteImageBuffer(url, args.productPageUrl);
    if (!ab) continue;
    const bytes = Buffer.from(ab);
    // Some images can be tiny thumbnails; we'll validate via sharp downstream.
    if (bytes.length < 256) continue;
    return { url, bytes };
  }
  return null;
}
