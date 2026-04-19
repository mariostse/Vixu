import type { ProductJson } from "@/types/database";
import { imageUrlsFromProductSnapshot } from "@/lib/images/snapshot-candidates";
import { orderedRankedAbsoluteImageUrls } from "@/lib/images/product-image";

/** Latest snapshot row shape from `product_snapshots` select("*"). */
export function resolveHeroPreviewUrl(
  snapshot: {
    hero_image_url?: string | null;
    product_json?: unknown;
    gallery_urls?: unknown;
    gallery_json?: unknown;
  } | null,
  sourceUrl: string | null,
): string | null {
  if (!snapshot) return null;
  if (
    typeof snapshot.hero_image_url === "string" &&
    snapshot.hero_image_url.trim()
  ) {
    return snapshot.hero_image_url.trim();
  }
  const pj = snapshot.product_json as ProductJson | null;
  if (!pj) return null;
  const candidates = imageUrlsFromProductSnapshot({
    hero_image_url: snapshot.hero_image_url,
    product_image_urls: pj.image_urls,
    variant_image_urls: pj.variant_image_urls,
    gallery_urls: snapshot.gallery_urls,
    gallery_json: snapshot.gallery_json,
  });
  const ranked = orderedRankedAbsoluteImageUrls(candidates, sourceUrl);
  return ranked[0] ?? null;
}
