import { bumpListingImageUrlResolution } from "@/lib/images/bump-listing-image-url-resolution";

/**
 * Extra image URL candidates from listing HTML / markdown.
 *
 * Listing scrapers often miss photos because:
 * - Hero lives in og:image / twitter:image, not <img src>
 * - Product schema uses JSON-LD `image` / `thumbnailUrl` (common on Shopify, etc.)
 * - Lazy loading uses data-src; responsive markup uses srcset
 * - Next.js wraps CDN URLs in `/_next/image?url=...`
 * - Reader APIs return Markdown with `![](url)` but sparse JSON `images`
 *
 * This does not replace a headless browser for heavy JS SPAs; it widens the net
 * for typical SSR / hybrid storefront HTML and reader markdown.
 */

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function looksLikeProductImageUrl(s: string): boolean {
  const t = s.trim();
  if (!/^https?:\/\//i.test(t) && !t.startsWith("//")) return false;
  
  // Reject obvious non-images
  if (/\.svg(\?|$)/i.test(t)) return false;
  
  // Reject brand logos, icons, and UI chrome (expanded patterns)
  if (
    /(logo|icon|favicon|sprite|badge|flag|trust|seal|avatar|social|share|brand|header|footer|nav|navigation|menu|topbar|sidebar|banner)(\b|\/|_|-|\.)/i.test(
      t,
    )
  )
    return false;
  
  // Reject brand/company logo specific patterns
  if (
    /(brand[-_]?logo|company[-_]?logo|site[-_]?logo|header[-_]?logo|footer[-_]?logo|nav[-_]?logo)/i.test(
      t,
    )
  )
    return false;
  
  // Reject common non-product image paths
  if (
    /\/(?:brands?|header|footer|nav|navigation|menu|banners?|ui|assets\/icons?|collections?)\//i.test(
      t,
    )
  )
    return false;
  
  // Accept explicit image extensions
  if (/\.(jpe?g|png|webp|gif|avif)(\?|#|$)/i.test(t)) return true;
  
  // Accept marketplace CDNs (eBay, Amazon, Gumtree, etc.)
  if (
    /ebay|ebaystatic|ebayimg|amazonaws|amazon\.com|media-amazon|gumtree|craigslist|facebook\.com\/marketplace|offerup|mercari|poshmark|depop|vinted|wallapop|leboncoin|kijiji|olx\.com|allegro|rakuten/i.test(
      t,
    )
  )
    return true;
  
  // Accept known commerce CDNs
  if (
    /shopify|imgix|cloudinary|akamai|fastly|bigcommerce|woocommerce|scene7|demandware|contentful/i.test(
      t,
    )
  )
    return true;
  
  // Accept if it has "product", "files", or CDN path (but not collections)
  if (/\/products?\//i.test(t)) return true;
  if (/\/cdn[\/\.]/i.test(t) && !/\/collections?\//i.test(t)) return true;
  if (/\/cdn\/shop\/files\//i.test(t)) return true;
  
  return false;
}

function pushStructuredImage(v: unknown, out: string[]): void {
  if (typeof v === "string") {
    const u = decodeHtmlEntities(v).trim();
    if (looksLikeProductImageUrl(u)) out.push(u.startsWith("//") ? `https:${u}` : u);
    return;
  }
  if (Array.isArray(v)) {
    for (const x of v.slice(0, 60)) pushStructuredImage(x, out);
    return;
  }
  if (v && typeof v === "object" && typeof (v as { url?: unknown }).url === "string") {
    pushStructuredImage((v as { url: string }).url, out);
  }
}

function walkLdForImageKeys(
  node: unknown,
  out: string[],
  depth: number,
  seen: WeakSet<object>,
): void {
  if (depth > 32 || node == null) return;
  if (typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const x of node.slice(0, 120)) walkLdForImageKeys(x, out, depth + 1, seen);
    return;
  }
  const o = node as Record<string, unknown>;
  if (seen.has(o)) return;
  seen.add(o);
  for (const [k, v] of Object.entries(o)) {
    // Exclude `logo` — it almost always contains brand/org logos, not product images
    if (k === "image" || k === "thumbnailUrl") {
      pushStructuredImage(v, out);
    } else if (typeof v === "object" && v !== null) {
      walkLdForImageKeys(v, out, depth + 1, seen);
    }
  }
}

function extractJsonLdImageFields(html: string): string[] {
  const out: string[] = [];
  const re =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    try {
      const data = JSON.parse(m[1].trim());
      walkLdForImageKeys(data, out, 0, new WeakSet());
    } catch {
      /* invalid JSON blocks are common */
    }
  }
  return out;
}

function extractMetaContentImages(html: string): string[] {
  const out: string[] = [];
  const patterns = [
    /<meta[^>]+property=["']og:image(?::url)?["'][^>]*content=["']([^"']+)["']/gi,
    /<meta[^>]*content=["']([^"']+)["'][^>]+property=["']og:image(?::url)?["']/gi,
    /<meta[^>]+name=["']twitter:image["'][^>]*content=["']([^"']+)["']/gi,
    /<meta[^>]*content=["']([^"']+)["'][^>]+name=["']twitter:image["']/gi,
  ];
  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) !== null) {
      out.push(decodeHtmlEntities(m[1]));
    }
  }
  return out;
}

function extractPlainImgSrcs(html: string): string[] {
  const out: string[] = [];
  // Capture full <img> tags so we can inspect alt text alongside src.
  const tagRe = /<img\s[^>]+>/gi;
  let tagMatch: RegExpExecArray | null;
  while ((tagMatch = tagRe.exec(html)) !== null) {
    const tag = tagMatch[0];

    // Extract the best src from the tag (prefer zoom/hires data attributes).
    const srcAttrs = [
      "data-zoom-src",
      "data-zoom",
      "data-old-hires",
      "data-a-dynamic-image",
      "data-src",
      "data-lazy-src",
      "data-original",
      "src",
    ];
    let bestSrc: string | null = null;
    for (const attr of srcAttrs) {
      const attrRe = new RegExp(`\\b${attr}=["']([^"']+)["']`, "i");
      const m = attrRe.exec(tag);
      if (m) {
        const v = decodeHtmlEntities(m[1]).trim();
        if (!v.startsWith("data:") && v.length > 10) {
          bestSrc = v;
          break;
        }
      }
    }
    if (!bestSrc) continue;

    // Extract alt and title to surface high-confidence product images first.
    const altMatch = /\balt=["']([^"']{3,120})["']/i.exec(tag);
    const altText = altMatch ? altMatch[1].toLowerCase() : "";
    const titleMatch = /\btitle=["']([^"']{3,120})["']/i.exec(tag);
    const titleText = titleMatch ? titleMatch[1].toLowerCase() : "";
    const combined = `${altText} ${titleText}`;

    // Reject images with alt/title text suggesting logos, brands, or UI chrome
    if (
      /(logo|brand|header|footer|navigation|menu|icon|sprite|company|site\s*identity)/i.test(
        combined,
      )
    ) {
      continue; // Skip this image entirely
    }

    // Check for alt/title signals suggesting product relevance.
    const isProductAlt =
      /(product|item|sku|style|colour|color|variant|detail|zoom|gallery|front|back|side|top|close[\s-]?up)/i.test(
        combined,
      ) && !/(icon|logo|badge|banner|review|testimonial|avatar|star|rating)/i.test(combined);

    if (isProductAlt) {
      // Push high-confidence product image to the front of the local batch.
      out.unshift(bestSrc);
    } else {
      out.push(bestSrc);
    }
  }
  return out;
}

function pickBestSrcsetUrl(srcset: string): string | null {
  const parts = srcset
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  type Row = { url: string; w: number };
  const rows: Row[] = [];
  for (const p of parts) {
    const url = p.split(/\s+/)[0];
    if (!url) continue;
    const abs =
      url.startsWith("//") ? `https:${url}` : url.startsWith("http") ? url : null;
    if (!abs) continue;
    const wMatch = p.match(/(\d+)w\b/);
    const w = wMatch ? parseInt(wMatch[1], 10) : 0;
    rows.push({ url: abs, w });
  }
  if (!rows.length) return null;
  rows.sort((a, b) => b.w - a.w || b.url.length - a.url.length);
  return rows[0]!.url;
}

function extractSrcsetCandidates(html: string): string[] {
  const out: string[] = [];
  const re = /srcset=["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const best = pickBestSrcsetUrl(m[1]);
    if (best) out.push(best);
  }
  return out;
}

function extractNextImageOptimizerUrls(html: string): string[] {
  const out: string[] = [];
  const re = /\/_next\/image\?[^"'\s>]+/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const frag = m[0];
    const idx = frag.indexOf("url=");
    if (idx === -1) continue;
    let qs = frag.slice(idx + 4);
    const end = qs.search(/[&"']/);
    if (end !== -1) qs = qs.slice(0, end);
    try {
      const decoded = decodeURIComponent(qs.replace(/\+/g, " "));
      if (decoded.startsWith("http")) out.push(decoded);
    } catch {
      /* ignore */
    }
  }
  return out;
}

function extractMarkdownImages(md: string): string[] {
  const out: string[] = [];
  const re = /!\[[^\]]*\]\((https?:[^)\s]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md)) !== null) out.push(m[1].trim());
  return out;
}

function extractLooseHttpsImageUrls(text: string): string[] {
  const re =
    /\b(https?:\/\/[^\s<>"')]+\.(?:jpe?g|png|webp|gif|avif))(?:\?[^\s<>"')]*)?/gi;
  return [...text.matchAll(re)].map((x) => x[1]!.trim()).slice(0, 100);
}

/**
 * Extract protocol-relative `//domain/path.jpg` CDN image URLs from raw text.
 * Shopify and similar platforms often embed these in script/JSON blocks that
 * don't get picked up by the https-only regex.
 */
function extractProtocolRelativeImageUrls(text: string): string[] {
  const re =
    /(\/\/[a-z0-9][\w.-]+\/[^\s<>"']+\.(?:jpe?g|png|webp|gif|avif))(?:\?[^\s<>"']*)?/gi;
  const out: string[] = [];
  for (const m of text.matchAll(re)) {
    const url = `https:${m[1]}${m[2] ?? ""}`.trim();
    if (looksLikeProductImageUrl(url)) out.push(url);
  }
  return out.slice(0, 100);
}

/**
 * Extract images from Shopify-style product JSON blocks embedded in
 * `<script type="application/json">` or `data-product-json` script tags.
 * These are common on Shopify stores where gallery images are not in <img> tags.
 */
function extractShopifyProductJsonImages(html: string): string[] {
  const out: string[] = [];
  // Match script tags with application/json or data-product-json attributes
  const re =
    /<script[^>]*(?:type=["']application\/json["']|data-product-json)[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    try {
      const data = JSON.parse(m[1].trim());
      // Walk known Shopify product JSON shapes for image arrays
      for (const key of ["images", "media", "variants"]) {
        const arr = (data as Record<string, unknown>)[key];
        if (!Array.isArray(arr)) continue;
        for (const item of arr.slice(0, 60)) {
          for (const imgKey of ["src", "original_src", "preview_image", "featured_image"]) {
            const v = (item as Record<string, unknown>)?.[imgKey];
            if (typeof v === "string") pushStructuredImage(v, out);
            else if (v && typeof v === "object") {
              const nested = (v as Record<string, unknown>).src;
              if (typeof nested === "string") pushStructuredImage(nested, out);
            }
          }
        }
      }
    } catch {
      /* ignore malformed JSON */
    }
  }
  return out;
}

function dedupePush(out: string[], seen: Set<string>, raw: string) {
  let u = raw.trim();
  if (u.startsWith("//")) u = `https:${u}`;
  if (u.length < 12 || seen.has(u)) return;
  if (!/^https?:\/\//i.test(u)) return;
  u = bumpListingImageUrlResolution(u);
  if (seen.has(u)) return;
  seen.add(u);
  out.push(u);
}

/**
 * Merge provider `imageUrls` with URLs mined from HTML + markdown-like text.
 */
export function mergeListingImageCandidates(args: {
  existing: readonly string[];
  html?: string | null;
  markdown?: string | null;
}): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of args.existing) dedupePush(out, seen, u);

  const html = args.html;
  if (html && html.length > 0) {
    for (const u of extractMetaContentImages(html)) dedupePush(out, seen, u);
    for (const u of extractJsonLdImageFields(html)) dedupePush(out, seen, u);
    for (const u of extractShopifyProductJsonImages(html)) dedupePush(out, seen, u);
    for (const u of extractPlainImgSrcs(html)) dedupePush(out, seen, u);
    for (const u of extractSrcsetCandidates(html)) dedupePush(out, seen, u);
    for (const u of extractNextImageOptimizerUrls(html)) dedupePush(out, seen, u);
  }

  const md = args.markdown;
  if (md && md.length > 0) {
    for (const u of extractMarkdownImages(md)) dedupePush(out, seen, u);
    for (const u of extractLooseHttpsImageUrls(md)) dedupePush(out, seen, u);
    for (const u of extractProtocolRelativeImageUrls(md)) dedupePush(out, seen, u);
  }

  return out.slice(0, 80);
}
