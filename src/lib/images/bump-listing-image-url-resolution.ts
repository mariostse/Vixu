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

    // Wix media (wix.com / static.wixstatic.com)
    // Pattern: /v1/fill/w_600,h_600,... → /v1/fill/w_2048,h_2048,...
    if (/wix\.com|wixstatic\.com/i.test(host)) {
      u.pathname = u.pathname.replace(
        /\/v1\/fill\/([^/]*)/,
        (_full, params: string) => {
          const replaced = params
            .replace(/\bw_(\d+)/g, (_m, n: string) => {
              const px = parseInt(n, 10);
              return px < TARGET_PX ? `w_${TARGET_PX}` : `w_${px}`;
            })
            .replace(/\bh_(\d+)/g, (_m, n: string) => {
              const px = parseInt(n, 10);
              return px < TARGET_PX ? `h_${TARGET_PX}` : `h_${px}`;
            });
          return `/v1/fill/${replaced}`;
        },
      );
      return u.toString();
    }

    // Squarespace CDN
    // Pattern: /s/photo.jpg → /s/photo.jpg (append ?format=2500w if no size params)
    if (/squarespace\.com|sqspcdn\.com/i.test(host)) {
      if (!u.searchParams.has("format") && !u.searchParams.has("w")) {
        u.searchParams.set("format", `${TARGET_PX}w`);
        return u.toString();
      }
      const fmt = u.searchParams.get("format") ?? "";
      const m = fmt.match(/^(\d+)w$/i);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n < TARGET_PX) {
          u.searchParams.set("format", `${TARGET_PX}w`);
          return u.toString();
        }
      }
    }

    // Bigcommerce CDN
    // Pattern: /stencil/500x500/... → /stencil/2048x2048/...
    if (/bigcommerce\.com|mybigcommerce\.com/i.test(host)) {
      u.pathname = u.pathname.replace(
        /\/stencil\/(\d+)x(\d+)\//,
        `/stencil/${TARGET_PX}x${TARGET_PX}/`,
      );
      return u.toString();
    }

    // Nike CDN — path preset pattern: /t_PDP_144_v1/ → /t_PDP_1728_v1/
    // Nike uses Scene7-style presets embedded in the path like t_PDP_<size>_v<n>
    if (/static\.nike\.com/i.test(host)) {
      u.pathname = u.pathname.replace(
        /\/t_PDP_(\d+)_v(\d+)\//i,
        (_m, _size: string, ver: string) => `/t_PDP_1728_v${ver}/`,
      );
      return u.toString();
    }

    // Scene7 / Adobe Dynamic Media (common on enterprise retail)
    // Pattern: ?wid=600&hei=600 → remove size constraints (Scene7 will serve native res)
    if (/scene7\.com|s7d\d+\.scene7/i.test(host)) {
      u.searchParams.delete("wid");
      u.searchParams.delete("hei");
      u.searchParams.delete("size");
      // Optionally request large
      u.searchParams.set("wid", String(TARGET_PX));
      return u.toString();
    }

    // Zalando / ZEOS CDN
    if (/zalandostatic\.com|zalando-static/i.test(host)) {
      // Pattern: /@600/image.jpg → /@2048/image.jpg
      u.pathname = u.pathname.replace(/@(\d+)\//, (_m, n: string) => {
        const px = parseInt(n, 10);
        return px < TARGET_PX ? `@${TARGET_PX}/` : `@${px}/`;
      });
      return u.toString();
    }

    // Generic width/w parameter (any CDN not covered above)
    const genericWKey = u.searchParams.has("width")
      ? "width"
      : u.searchParams.has("w")
        ? "w"
        : null;
    if (genericWKey) {
      const w = parseInt(u.searchParams.get(genericWKey) ?? "0", 10);
      if (w > 0 && w < TARGET_PX) {
        u.searchParams.set(genericWKey, String(clampTarget(w)));
        return u.toString();
      }
    }
  } catch {
    return raw;
  }

  return raw.startsWith("//") ? `https:${raw}` : raw;
}