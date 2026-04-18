/**
 * Heuristic ranking: prefer PDP product photography, deprioritize storefront "chrome"
 * (country flags, icons, payment sprites, tiny UI assets) that are still valid rasters.
 */

export function scoreProductHeroImageUrl(url: string): number {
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

  // Strong negatives — locale / region / nav chrome (e.g. Union Jack selector)
  if (
    /(\b|\/)(flag|flags|union|jack|locale|lang(?:uage)?|country|region|selector|breadcrumb|navigation|nav-menu|footer|header|sprite|favicon|badge|sticker|trust|payment|paypal|klarna|afterpay|visa|mastercard|apple-pay|google-pay)(\/|\b|\.)/i.test(
      path,
    )
  ) {
    score -= 120;
  }
  if (/(britain|england|scotland|wales|united-kingdom|uk-en|en-gb|gb-en|eur-|us-flag)/i.test(path)) {
    score -= 120;
  }
  if (/\.svg(\?|$)/i.test(path)) score -= 80;
  if (/\/(blog|stories|campaign|journal|explore|community|about)(\/|\?)/i.test(path)) {
    score -= 40;
  }

  // Mild negatives
  if (/(logo|icon|avatar|social|pinterest|facebook|twitter|instagram)(\/|\b|\.)/i.test(path)) {
    score -= 45;
  }
  if (/[?&](?:width|w|wid|hei|sz)=\s*(\d+)/i.test(path)) {
    const m = path.match(/[?&](?:width|w|wid)=\s*(\d+)/i);
    const n = m ? parseInt(m[1], 10) : 0;
    if (n > 0 && n < 140) score -= 40;
  }

  // Positives — typical commerce product imagery
  if (/\/products\//i.test(path)) score += 70;
  if (/(product|sku|style|hero|feature|zoom|gallery|pdp|main)/i.test(path)) score += 28;
  if (/cdn\.shopify\.com/i.test(host)) score += 45;
  if (/cdn\.shopify\.com/i.test(host) && /\/(files|assets)\//i.test(path)) score += 22;
  if (/[?&](?:width|w|wid)=\s*(\d+)/i.test(path)) {
    const m = path.match(/[?&](?:width|w|wid)=\s*(\d+)/i);
    const n = m ? parseInt(m[1], 10) : 0;
    if (n >= 1000) score += 38;
    else if (n >= 600) score += 28;
    else if (n >= 400) score += 18;
  }
  if (/\.(jpe?g|webp|png)(\?|$)/i.test(path)) score += 8;
  if (/cloudinary|imgix|akamai|fastly|scene7|demandware|bigcommerce|contentful/i.test(host)) {
    score += 14;
  }

  return score;
}

/** Stable sort: higher score first, then original order. */
export function rankAbsoluteImageUrls(urls: readonly string[]): string[] {
  return [...urls]
    .map((u, i) => ({ u, i, s: scoreProductHeroImageUrl(u) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.u);
}
