import type { ProductJson } from "@/types/database";
import { orderedRankedAbsoluteImageUrls } from "@/lib/images/product-image";
import { imageUrlsFromProductSnapshot } from "@/lib/images/snapshot-candidates";

/** Stored on `product_snapshots.metadata_json`. */
export const SELECTED_LISTING_IMAGE_URLS_META_KEY = "selected_image_urls";

/**
 * Compare listing image URLs with the same heuristics on client and server so
 * a saved selection survives minor string differences (e.g. http/https, hash,
 * trailing slash) between UI state and snapshot ranking.
 */
export function listingUrlsLooselyMatch(a: string, b: string): boolean {
  const x = a.trim();
  const y = b.trim();
  if (!x || !y) return false;
  if (x === y) return true;
  try {
    const ua = new URL(x);
    const ub = new URL(y);
    ua.hash = "";
    ub.hash = "";
    ua.protocol = "https:";
    ub.protocol = "https:";
    if (ua.href === ub.href) return true;
    const pathA = ua.pathname.replace(/\/$/, "") || "/";
    const pathB = ub.pathname.replace(/\/$/, "") || "/";
    const refA = `${ua.host.toLowerCase()}${pathA}${ua.search}`;
    const refB = `${ub.host.toLowerCase()}${pathB}${ub.search}`;
    return refA === refB;
  } catch {
    return false;
  }
}

function resolveSelectedToRankedUrl(
  rankedFull: string[],
  selectedOne: string,
): string | undefined {
  const t = selectedOne.trim();
  if (!t) return undefined;
  const exact = rankedFull.find((r) => r === t);
  if (exact) return exact;
  return rankedFull.find((r) => listingUrlsLooselyMatch(r, t));
}

export function parseSelectedListingImageUrls(metadata: unknown): string[] {
  if (!metadata || typeof metadata !== "object") return [];
  const raw = (metadata as Record<string, unknown>)[
    SELECTED_LISTING_IMAGE_URLS_META_KEY
  ];
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const x of raw) {
    if (typeof x === "string" && x.trim().length > 0) out.push(x.trim());
  }
  return out;
}

/** Full ranked pool from snapshot + product (same pipeline as generate). */
export function fullRankedListingImageUrls(args: {
  hero_image_url?: string | null;
  productJson: ProductJson | null;
  gallery_urls?: unknown;
  gallery_json?: unknown;
  productPageUrl: string | null;
}): string[] {
  const pj = args.productJson;
  if (!pj) return [];
  const candidates = imageUrlsFromProductSnapshot({
    hero_image_url: args.hero_image_url,
    product_image_urls: pj.image_urls,
    variant_image_urls: pj.variant_image_urls,
    gallery_urls: args.gallery_urls,
    gallery_json: args.gallery_json,
  });
  return orderedRankedAbsoluteImageUrls(candidates, args.productPageUrl);
}

/**
 * When `selected` is non-empty and every entry exists in `rankedFull`, returns
 * that list (order preserved, first occurrence wins). Otherwise returns
 * `rankedFull`.
 */
export function applyListingImageAllowlist(
  rankedFull: string[],
  selected: string[] | null | undefined,
): string[] {
  if (!selected?.length) return rankedFull;
  const out: string[] = [];
  for (const s of selected) {
    const hit = resolveSelectedToRankedUrl(rankedFull, s);
    if (!hit || out.includes(hit)) continue;
    out.push(hit);
  }
  return out.length > 0 ? out : rankedFull;
}

/** True when `subset` contains the same URLs as `rankedFull` (as sets). */
export function selectionCoversAllRanked(
  subset: string[],
  rankedFull: string[],
): boolean {
  if (subset.length !== rankedFull.length || rankedFull.length === 0) {
    return false;
  }
  const full = new Set(rankedFull);
  const sub = new Set(subset);
  if (full.size !== sub.size) return false;
  for (const u of sub) {
    if (!full.has(u)) return false;
  }
  return true;
}
