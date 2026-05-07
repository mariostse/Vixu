import type { ListingFontSource } from "@/lib/fonts/listing-font-types";
import { fetchUrlWithSafeRedirects } from "@/lib/security/safe-server-fetch-url";

function resolveUrl(raw: string, baseUrl: string): string | null {
  const s = raw.trim().replace(/^url\(/i, "").replace(/\)$/i, "").replace(/^['"]|['"]$/g, "");
  if (!s || s.startsWith("data:")) return null;
  try {
    return new URL(s, baseUrl).href;
  } catch {
    return null;
  }
}

function normalizeFamily(name: string): string {
  return name
    .replace(/!important/gi, "")
    .replace(/['"]/g, "")
    .split(",")[0]!
    .trim();
}

/** Pull text inside all <style>...</style> blocks. */
function extractInlineStyleCss(html: string): string {
  const parts: string[] = [];
  const re = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    parts.push(m[1]);
  }
  return parts.join("\n");
}

/** Linked stylesheets — absolute URLs only, cap count + size. */
function extractStylesheetHrefs(html: string, pageUrl: string): string[] {
  const out: string[] = [];
  const re = /<link[^>]+>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const tag = m[0];
    if (!/rel\s*=\s*["']stylesheet["']/i.test(tag)) continue;
    const hm = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i);
    if (!hm) continue;
    const abs = resolveUrl(hm[1], pageUrl);
    if (abs?.startsWith("https://")) out.push(abs);
  }
  return [...new Set(out)].slice(0, 6);
}

export async function collectListingStylesheetCss(
  html: string,
  pageUrl: string,
): Promise<string> {
  let blob = extractInlineStyleCss(html);
  const sheets = extractStylesheetHrefs(html, pageUrl);
  const origin = (() => {
    try {
      return new URL(pageUrl).origin;
    } catch {
      return "";
    }
  })();

  for (const href of sheets) {
    if (blob.length > 900_000) break;
    try {
      if (origin && !href.startsWith(origin) && !href.includes("fonts.googleapis")) {
        /* still try — many CDNs are cross-origin */
      }
      const res = await fetchUrlWithSafeRedirects(href, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "text/css,*/*;q=0.1",
          Referer: pageUrl,
        },
        cache: "no-store",
      });
      if (!res.ok) continue;
      const css = await res.text();
      blob += `\n/* sheet: ${href} */\n${css.slice(0, 450_000)}`;
    } catch {
      /* ignore */
    }
  }
  return blob;
}

function parseSrcUrls(srcValue: string, baseUrl: string): string[] {
  const urls: string[] = [];
  const re = /url\s*\(\s*['"]?([^'")]+)['"]?\s*\)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(srcValue)) !== null) {
    const abs = resolveUrl(m[1], baseUrl);
    if (abs && /\.(woff2|woff|ttf|otf)(\?|$)/i.test(abs)) urls.push(abs);
  }
  return urls;
}

function pickPreferredFontUrl(urls: string[]): string | null {
  const byFmt = (fmt: string) => urls.find((u) => new RegExp(`${fmt}(\\?|$)`, "i").test(u));
  return (
    byFmt("woff2") ??
    byFmt("woff") ??
    byFmt("ttf") ??
    byFmt("otf") ??
    urls[0] ??
    null
  );
}

/**
 * Parse @font-face rules from concatenated CSS and return downloadable font URLs.
 */
export function extractListingFontSources(css: string, pageUrl: string): ListingFontSource[] {
  const out: ListingFontSource[] = [];
  const seenUrl = new Set<string>();

  const faceRe = /@font-face\s*\{([\s\S]*?)\}/gi;
  let fm: RegExpExecArray | null;
  while ((fm = faceRe.exec(css)) !== null) {
    const block = fm[1];
    const famMatch = block.match(/font-family\s*:\s*([^;]+);/i);
    if (!famMatch) continue;
    const family = normalizeFamily(famMatch[1]);
    if (!family || /^(sans-serif|serif|monospace|system-ui|inherit)$/i.test(family)) {
      continue;
    }

    const srcMatch = block.match(/src\s*:\s*([^;]+);/i);
    if (!srcMatch) continue;
    const urls = parseSrcUrls(srcMatch[1], pageUrl);
    const url = pickPreferredFontUrl(urls);
    if (!url || seenUrl.has(url)) continue;
    seenUrl.add(url);

    let weight: string | undefined;
    const wMatch = block.match(/font-weight\s*:\s*([^;]+);/i);
    if (wMatch) weight = wMatch[1].trim().replace(/['"]/g, "");

    let style: string | undefined;
    const sMatch = block.match(/font-style\s*:\s*([^;]+);/i);
    if (sMatch) style = sMatch[1].trim();

    out.push({ family, url, weight, style });
    if (out.length >= 16) break;
  }

  return out;
}

/**
 * Full pipeline: inline + linked CSS, then @font-face extraction.
 */
export async function discoverListingFontSources(
  html: string,
  pageUrl: string,
): Promise<ListingFontSource[]> {
  const css = await collectListingStylesheetCss(html, pageUrl);
  return extractListingFontSources(css, pageUrl);
}
