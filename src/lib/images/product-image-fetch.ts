import "server-only";
import { fetchUrlWithSafeRedirects } from "@/lib/security/safe-server-fetch-url";
import { orderedRankedAbsoluteImageUrls } from "@/lib/images/product-image";

export async function fetchRemoteImageBuffer(
  url: string,
  productPageUrl: string | null | undefined,
): Promise<ArrayBuffer | null> {
  let referer: string | undefined;
  let origin: string | undefined;
  try {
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
    const res = await fetchUrlWithSafeRedirects(url, {
      headers,
      cache: "no-store",
    });
    if (!res.ok) return null;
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
    if (bytes.length < 256) continue;
    return { url, bytes };
  }
  return null;
}
