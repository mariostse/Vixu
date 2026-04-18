/**
 * Short product title for PNG overlays — strip listing chrome (# prefix, "| Brand | Region").
 */
export function normalizeProductTitleForOverlay(raw: string): string {
  let s = raw.trim();
  if (!s) return "Product";
  s = s.replace(/^#+\s*/, "");
  const pipe = s.indexOf("|");
  if (pipe !== -1) {
    s = s.slice(0, pipe).trim();
  }
  s = s.replace(/\s+/g, " ").trim();
  if (!s) return "Product";
  return s.slice(0, 120);
}

/** Prefer structured `product_name`, then project title, then last URL path segment. */
export function displayProductTitleForGeneration(opts: {
  productName: string;
  projectProductTitle?: string | null;
  sourceUrl?: string | null;
}): string {
  if (opts.productName.trim()) {
    return normalizeProductTitleForOverlay(opts.productName);
  }
  if (opts.projectProductTitle?.trim()) {
    return normalizeProductTitleForOverlay(opts.projectProductTitle);
  }
  if (opts.sourceUrl) {
    try {
      const parts = new URL(opts.sourceUrl).pathname.split("/").filter(Boolean);
      const last = parts[parts.length - 1];
      if (last) {
        const decoded = decodeURIComponent(last).replace(/[-_]+/g, " ");
        return normalizeProductTitleForOverlay(decoded);
      }
    } catch {
      /* ignore */
    }
  }
  return "Product";
}
