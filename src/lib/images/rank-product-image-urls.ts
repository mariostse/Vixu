/**
 * Heuristic ranking: prefer PDP product photography, deprioritize storefront "chrome"
 * (country flags, icons, payment sprites, tiny UI assets) that are still valid rasters.
 */

import { bumpListingImageUrlResolution } from "@/lib/images/bump-listing-image-url-resolution";

/**
 * Hard reject: returns true if URL should be excluded entirely (not just scored low).
 */
function shouldRejectImageUrl(url: string): boolean {
  let path = "";
  try {
    const u = new URL(url);
    path = `${u.pathname}${u.search}`.toLowerCase();
  } catch {
    return true;
  }

  // Reject SVGs
  if (/\.svg(\?|$)/i.test(path)) return true;

  // Reject explicit thumbnail/icon/small patterns in filename
  if (
    /(\b|\/|_|-)(thumb|thumbnail|icon|avatar|small|xs|tiny|mini|micro|sm|badge|chip|swatch|preview|list|card)(\b|\/|_|-|\.)/i.test(
      path,
    )
  )
    return true;

  // Reject common UI chrome patterns, brand logos, and navigation elements
  if (
    /(\b|\/)(logo|favicon|sprite|flag|trust|seal|payment|paypal|klarna|afterpay|visa|mastercard|amex|discover|apple-pay|google-pay|shop-pay|breadcrumb|nav|menu|arrow|chevron|close|hamburger|search|cart|wishlist|account|user|profile|star|rating|social|share|pinterest|facebook|twitter|instagram|youtube|tiktok|linkedin|whatsapp|brand|header|footer|navigation|navbar|sidebar|topbar|bottombar|menubar)(\/|\b|\.)/i.test(
      path,
    )
  )
    return true;

  // Reject brand/company logo patterns (common on e-commerce sites)
  if (
    /(brand[-_]?logo|company[-_]?logo|site[-_]?logo|logo[-_]?white|logo[-_]?black|logo[-_]?dark|logo[-_]?light|logo[-_]?svg|logo[-_]?png|identity[-_]?logo|header[-_]?logo|footer[-_]?logo|nav[-_]?logo)/i.test(
      path,
    )
  )
    return true;

  // Reject common brand/header/footer/category path segments
  if (
    /\/(?:brands?|header|footer|nav|navigation|menu|top-bar|side-bar|collections?)\//i.test(path)
  )
    return true;

  // Reject common support/brand imagery that isn't a product photo
  if (
    /(size[-_]?guide|size[-_]?chart|size[-_]?table|fit[-_]?guide|1[-_]?percent|one[-_]?percent|1pct|planet[-_]?badge|sustainability[-_]?badge|eco[-_]?badge|certif|partners?[-_]?badge|accreditation)/i.test(
      path,
    )
  )
    return true;
  // Reject Nike small path presets (t_PDP_144_v1, t_PDP_72_v1, etc.)
  const nikeSizeMatch = path.match(/\/t_pdp_(\d+)_v\d+\//i);
  if (nikeSizeMatch) {
    const px = parseInt(nikeSizeMatch[1], 10);
    if (px > 0 && px < 800) return true;
  }

  const widthMatch = path.match(/[?&_\-/](w|width|wid|size)[\s=_-]?(\d+)/i);
  if (widthMatch) {
    const w = parseInt(widthMatch[2], 10);
    if (w > 0 && w < 800) return true;
  }

  // Reject height < 800
  const heightMatch = path.match(/[?&_\-/](h|height|hei)[\s=_-]?(\d+)/i);
  if (heightMatch) {
    const h = parseInt(heightMatch[2], 10);
    if (h > 0 && h < 800) return true;
  }

  // Reject dimension patterns like 400x400, 600x600 in filename
  const dimPattern = /[-_/](\d+)x(\d+)(\b|\.)/i;
  const dimMatch = path.match(dimPattern);
  if (dimMatch) {
    const w = parseInt(dimMatch[1], 10);
    const h = parseInt(dimMatch[2], 10);
    if ((w > 0 && w < 800) || (h > 0 && h < 800)) return true;
  }

  return false;
}

export function scoreProductHeroImageUrl(url: string): number {
  if (shouldRejectImageUrl(url)) return -10_000;

  let score = 0;
  let path = "";
  let host = "";
  try {
    const u = new URL(url);
    host = u.host.toLowerCase();
    path = `${u.pathname}${u.search}`.toLowerCase();
  } catch {
    return -10_000;
  }

  // Strong negatives — marketing/editorial content
  if (
    /\/(blog|article|post|news|stories|campaign|journal|magazine|explore|community|about|press|media|event)(\/|\?)/i.test(
      path,
    )
  ) {
    score -= 100;
  }

  // Negative — lifestyle/scene/model shots often not the hero
  if (/(lifestyle|model|scene|banner|hero-banner|editorial)/i.test(path))
    score -= 40;

  // Mild negatives for utility images
  if (/(swatch|color|colour|texture|material|fabric|pattern)(\b|\/|_|-|\.)/i.test(path))
    score -= 30;

  // Note: dimensions < 800 already rejected in shouldRejectImageUrl

  // Positives — typical commerce product imagery
  if (/\/products\//i.test(path)) score += 80;
  if (
    /(product|sku|style|item|hero|feature|detail|zoom|gallery|pdp|main|large|xlarge|xxl|full|master)(\b|\/|_|-|\.)/i.test(
      path,
    )
  )
    score += 35;

  // Marketplace-specific positives
  if (/ebay|ebaystatic|ebayimg/i.test(host)) {
    score += 50;
    if (/\/s-l\d{3,4}\./i.test(path)) score += 30; // eBay image sizing pattern (s-l1600, s-l1200, etc.)
  }
  if (/amazonaws\.com|media-amazon/i.test(host)) {
    score += 50;
    if (/\/images\/I\//i.test(path)) score += 25; // Amazon product image path
  }
  if (
    /gumtree|craigslist|facebook\.com|offerup|mercari|poshmark|depop|vinted|wallapop|leboncoin|kijiji|olx\.com|allegro|rakuten/i.test(
      host,
    )
  ) {
    score += 45;
  }

  // Standard e-commerce CDNs
  if (/cdn\.shopify\.com/i.test(host)) score += 50;
  if (/cdn\.shopify\.com/i.test(host) && /\/(files|assets|products)\//i.test(path))
    score += 25;

  // Reward large advertised dimensions
  if (/[?&](?:width|w|wid)=\s*(\d+)/i.test(path)) {
    const m = path.match(/[?&](?:width|w|wid)=\s*(\d+)/i);
    const n = m ? parseInt(m[1], 10) : 0;
    if (n >= 2048) score += 70;
    else if (n >= 1600) score += 60;
    else if (n >= 1200) score += 50;
    else if (n >= 1000) score += 40;
    else if (n >= 800) score += 30;
    else if (n >= 600) score += 20;
  }

  // Reward common image CDNs (including marketplaces)
  if (/\.(jpe?g|webp|png)(\?|$)/i.test(path)) score += 10;
  if (
    /cloudinary|imgix|akamai|fastly|scene7|demandware|bigcommerce|contentful|shopify|woocommerce|squarespace|wix|ebay|ebaystatic|ebayimg|amazonaws|media-amazon|gumtree/i.test(
      host,
    )
  ) {
    score += 18;
  }

  return score;
}

/** Stable sort: higher score first, then original order. Filters out rejected URLs. */
export function rankAbsoluteImageUrls(urls: readonly string[]): string[] {
  const seen = new Set<string>();
  const deduped: string[] = [];
  for (const raw of urls) {
    const u = bumpListingImageUrlResolution(raw);
    if (seen.has(u)) continue;
    seen.add(u);
    deduped.push(u);
  }
  return deduped
    .map((u, i) => ({ u, i, s: scoreProductHeroImageUrl(u) }))
    .filter((x) => x.s > -10_000)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.u);
}
