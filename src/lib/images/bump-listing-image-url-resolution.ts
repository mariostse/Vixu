/**
 * Rewrite common commerce CDN URLs to request larger rasters without extra HTTP.
 * Conservative: only known hosts/patterns, capped size.
 */

const TARGET_PX = 2048;
const MAX_PX = 3840;

/** Marketplace-specific URL bumping patterns */
const MARKETPLACE_PATTERNS = {
  ebay: {
    // eBay uses s-lXXXX.jpg pattern (e.g., s-l1600.jpg, s-l500.jpg)
    regex: /\/s-l(\d+)\./i,
    replacement: () => `/s-l${TARGET_PX}.`,
  },
  amazon: {
    // Amazon uses _SLXXX_ or ._SLXXX_ pattern
    regex: /[._]SL(\d+)[._]/i,
    replacement: (_match: string, num: string) => {
      const n = parseInt(num, 10);
      return n < TARGET_PX ? `._SL${TARGET_PX}_.` : _match;
    },
  },
};

function clampTarget(n: number): number {
  return Math.min(Math.max(n, TARGET_PX), MAX_PX);
}

/**
 * Returns a possibly-upgraded URL; on failure or unknown patterns returns input.
 */
export function bumpListingImageUrlResolution(url: string): string {
  const raw = url.trim();
  if (!raw || raw.startsWith("data:")) return raw;

  try {
    const u = new URL(raw.startsWith("//") ? `https:${raw}` : raw);
    const host = u.host.toLowerCase();

    // eBay marketplace
    if (/ebay|ebaystatic|ebayimg/i.test(host)) {
      const match = u.pathname.match(MARKETPLACE_PATTERNS.ebay.regex);
      if (match) {
        const currentSize = parseInt(match[1], 10);
        if (currentSize < TARGET_PX) {
          u.pathname = u.pathname.replace(
            MARKETPLACE_PATTERNS.ebay.regex,
            MARKETPLACE_PATTERNS.ebay.replacement,
          );
          return u.toString();
        }
      }
      return u.toString();
    }

    // Amazon marketplace
    if (/amazonaws\.com|media-amazon/i.test(host)) {
      const path = u.pathname;
      if (MARKETPLACE_PATTERNS.amazon.regex.test(path)) {
        u.pathname = path.replace(
          MARKETPLACE_PATTERNS.amazon.regex,
          MARKETPLACE_PATTERNS.amazon.replacement as (match: string, num: string) => string,
        );
        return u.toString();
      }
      return u.toString();
    }

    // Shopify CDN
    if (
      host.includes("cdn.shopify.com") ||
      host.endsWith(".shopifycdn.com") ||
      host.includes("shopifycdn.com")
    ) {
      const w = u.searchParams.get("width");
      if (w) {
        const n = parseInt(w, 10);
        if (n > 0 && n < TARGET_PX) {
          u.searchParams.set("width", String(clampTarget(n)));
          return u.toString();
        }
        return u.toString();
      }
      if (/\/files\/|\/products\//i.test(u.pathname)) {
        u.searchParams.set("width", String(TARGET_PX));
        return u.toString();
      }
      return u.toString();
    }

    // Cloudinary
    if (/cloudinary\.com/i.test(host)) {
      u.pathname = u.pathname.replace(/\b([wh])_(\d+)\b/g, (full, dim, numStr) => {
        const n = parseInt(String(numStr), 10);
        if (n >= TARGET_PX) return full;
        return `${String(dim)}_${String(clampTarget(n))}`;
      });
      return u.toString();
    }

    // imgix
    if (host.includes("imgix.net")) {
      for (const key of ["w", "width"]) {
        const v = u.searchParams.get(key);
        if (!v) continue;
        const n = parseInt(v, 10);
        if (n > 0 && n < TARGET_PX) {
          u.searchParams.set(key, String(clampTarget(n)));
          return u.toString();
        }
      }
    }

    // Generic width/w parameter
    if (u.searchParams.has("w") || u.searchParams.has("width")) {
      const wKey = u.searchParams.has("w") ? "w" : "width";
      const w = parseInt(u.searchParams.get(wKey) ?? "0", 10);
      if (w > 0 && w < TARGET_PX) {
        u.searchParams.set(wKey, String(clampTarget(w)));
        return u.toString();
      }
    }
  } catch {
    return raw;
  }

  return raw.startsWith("//") ? `https:${raw}` : raw;
}