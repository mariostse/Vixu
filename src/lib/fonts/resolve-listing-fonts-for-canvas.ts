import type { ListingFontSource } from "@/lib/fonts/listing-font-types";
import { fetchUrlWithSafeRedirects } from "@/lib/security/safe-server-fetch-url";

/** Read font URLs stored on `product_snapshots.metadata_json` at scrape time. */
export function parseListingFontSourcesFromMetadata(
  metadata: unknown,
): ListingFontSource[] {
  if (!metadata || typeof metadata !== "object") return [];
  const raw = (metadata as { listingFontSources?: unknown }).listingFontSources;
  if (!Array.isArray(raw)) return [];
  const out: ListingFontSource[] = [];
  for (const x of raw) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    const family = typeof o.family === "string" ? o.family.trim() : "";
    const url = typeof o.url === "string" ? o.url.trim() : "";
    if (!family || !url.startsWith("http")) continue;
    const weight = typeof o.weight === "string" ? o.weight : undefined;
    const style = typeof o.style === "string" ? o.style : undefined;
    out.push({ family, url, weight, style });
  }
  return out.slice(0, 16);
}

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** Fixed canvas aliases so `ctx.font` can reference registered webfonts safely. */
export const LISTING_FONT_REGULAR_ALIAS = "VixuListingFont";
export const LISTING_FONT_BOLD_ALIAS = "VixuListingFont Bold";

async function fetchBinary(url: string, productPageUrl: string): Promise<Buffer | null> {
  let origin: string | undefined;
  try {
    origin = new URL(productPageUrl).origin;
  } catch {
    origin = undefined;
  }
  try {
    const res = await fetchUrlWithSafeRedirects(url, {
      headers: {
        "User-Agent": UA,
        Accept: "*/*",
        Referer: productPageUrl,
        ...(origin ? { Origin: origin } : {}),
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const ab = await res.arrayBuffer();
    const buf = Buffer.from(ab);
    if (buf.length < 80) return null;
    return buf;
  } catch {
    return null;
  }
}

function weightScore(w?: string): number {
  if (!w) return 400;
  const n = parseInt(w.replace(/\D/g, ""), 10);
  if (!Number.isNaN(n)) return Math.min(900, Math.max(100, n));
  if (/bold|bolder|700|800|900/i.test(w)) return 700;
  if (/medium|600/i.test(w)) return 600;
  if (/light|300|200|100/i.test(w)) return 300;
  if (/normal|regular|400/i.test(w)) return 400;
  return 400;
}

export type ResolvedListingFonts = {
  regular: Buffer | null;
  bold: Buffer | null;
  canvasFamily: string;
  canvasFamilyBold: string;
};

/**
 * Download @font-face files and pick regular + bold-ish variants for overlay text.
 */
export async function resolveListingFontsForCanvas(args: {
  sources: ListingFontSource[];
  productPageUrl: string;
}): Promise<ResolvedListingFonts> {
  const empty: ResolvedListingFonts = {
    regular: null,
    bold: null,
    canvasFamily: LISTING_FONT_REGULAR_ALIAS,
    canvasFamilyBold: LISTING_FONT_BOLD_ALIAS,
  };
  if (!args.sources.length || !args.productPageUrl) return empty;

  const byUrl = new Map<string, ListingFontSource>();
  for (const s of args.sources) {
    if (!byUrl.has(s.url)) byUrl.set(s.url, s);
  }

  type Row = { buf: Buffer; w: number; url: string };
  const rows: Row[] = [];
  for (const s of byUrl.values()) {
    const buf = await fetchBinary(s.url, args.productPageUrl);
    if (!buf) continue;
    rows.push({ buf, w: weightScore(s.weight), url: s.url });
  }
  if (!rows.length) return empty;

  const regular = rows.reduce((a, b) =>
    Math.abs(a.w - 400) < Math.abs(b.w - 400)
      ? a
      : Math.abs(a.w - 400) === Math.abs(b.w - 400)
        ? (a.buf.length >= b.buf.length ? a : b)
        : b,
  );
  const boldCandidate =
    rows.find((r) => r.w >= 600) ??
    rows.find((r) => r.w >= 500) ??
    rows.filter((r) => r.url !== regular.url)[0] ??
    regular;

  return {
    regular: regular.buf,
    bold: boldCandidate.buf,
    canvasFamily: LISTING_FONT_REGULAR_ALIAS,
    canvasFamilyBold: LISTING_FONT_BOLD_ALIAS,
  };
}
