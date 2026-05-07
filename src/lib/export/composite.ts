import { existsSync } from "fs";
import { join } from "path";
import sharp from "sharp";
import type { ListingFontSource } from "@/lib/fonts/listing-font-types";
import {
  resolveListingFontsForCanvas,
  type ResolvedListingFonts,
} from "@/lib/fonts/resolve-listing-fonts-for-canvas";
import type { CreativeBrief } from "@/types/database";
import { fetchRemoteImageBuffer } from "@/lib/images/product-image-fetch";
import { orderedRankedAbsoluteImageUrls } from "@/lib/images/product-image";
import { scoreProductHeroImageUrl } from "@/lib/images/rank-product-image-urls";

const ratioMap: Record<string, { w: number; h: number }> = {
  "1:1": { w: 1080, h: 1080 },
  "4:5": { w: 1080, h: 1350 },
  "9:16": { w: 1080, h: 1920 },
  "16:9": { w: 1920, h: 1080 },
};

/** Skia canvas 2D context — typed loosely so we do not static-import `@napi-rs/canvas` (breaks webpack). */
type OverlayCtx = {
  beginPath(): void;
  moveTo(x: number, y: number): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, radius: number): void;
  closePath(): void;
  fill(): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  textBaseline: CanvasTextBaseline;
  fillStyle: string | CanvasGradient;
  font: string;
  textAlign: CanvasTextAlign;
};

type CanvasGradient = {
  addColorStop(offset: number, color: string): void;
};

type NapiCanvasFonts = {
  registerFromPath(path: string, nameAlias?: string): boolean;
  register(font: Buffer, nameAlias?: string): unknown;
};

type NapiCanvasModule = {
  createCanvas: (w: number, h: number) => {
    getContext: (mode: "2d") => OverlayCtx;
    toBuffer: (mime: "image/png") => Buffer;
  };
  GlobalFonts: NapiCanvasFonts;
};

let napiCanvasMod: NapiCanvasModule | null = null;

async function loadNapiCanvas(): Promise<NapiCanvasModule> {
  if (napiCanvasMod) return napiCanvasMod;
  // Native N-API addon: webpack must not parse/bundle it (fails with "module not found" under `--webpack`).
  const mod = (await import(
    /* webpackIgnore: true */
    "@napi-rs/canvas"
  )) as NapiCanvasModule;
  napiCanvasMod = mod;
  return mod;
}

/** XML 1.0 disallows most C0 controls; strip so overlay copy stays sane. */
function sanitizeOverlayLine(s: string, maxLen: number): string {
  const t = s
    .slice(0, maxLen)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t;
}

/**
 * Keep overlay copy mostly Latin-1 friendly. Canvas/Skia is better than librsvg here,
 * but we still normalize marketing punctuation for consistency.
 */
function asciiOverlayText(s: string, maxLen: number): string {
  let t = sanitizeOverlayLine(s, maxLen);
  t = t
    .replace(/™/g, " TM")
    .replace(/®/g, " (R)")
    .replace(/©/g, "(C)")
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/–|—/g, "-")
    .replace(/…/g, "...")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
  t = t.replace(/[^\x20-\x7E]/g, " ");
  return t.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function fallbackBase(w: number, h: number) {
  return sharp({
    create: {
      width: w,
      height: h,
      channels: 3,
      background: { r: 58, g: 56, b: 52 },
    },
  });
}

function looksLikeRasterMagic(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  )
    return true;
  // WebP RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  )
    return true;
  // ISO-BMFF (AVIF/HEIF) starts with ....ftyp
  if (
    buf[4] === 0x66 && // f
    buf[5] === 0x74 && // t
    buf[6] === 0x79 && // y
    buf[7] === 0x70 // p
  ) {
    const brand = buf.toString("ascii", 8, 12);
    if (
      brand === "avif" ||
      brand === "avis" ||
      brand === "mif1" ||
      brand === "msf1" ||
      brand === "heic" ||
      brand === "heif" ||
      brand === "heix" ||
      brand === "hev1" ||
      brand === "hvc1"
    ) {
      return true;
    }
  }
  return false;
}

async function validateRasterBuffer(buf: Buffer): Promise<boolean> {
  if (!looksLikeRasterMagic(buf)) return false;
  try {
    const meta = await sharp(buf).metadata();
    if (!meta.width || !meta.height) return false;
    if (meta.width < 16 || meta.height < 16) return false;
    const ok = new Set([
      "jpeg",
      "jpg",
      "png",
      "webp",
      "gif",
      "tiff",
      "avif",
      "heif",
      "raw",
    ]);
    if (meta.format && !ok.has(meta.format)) return false;
    return true;
  } catch {
    return false;
  }
}

let dejavuFontsReady = false;

function ensureDejaVuFonts(GlobalFonts: NapiCanvasFonts): void {
  if (dejavuFontsReady) return;
  const dir = join(process.cwd(), "node_modules", "dejavu-fonts-ttf", "ttf");
  const regular = join(dir, "DejaVuSans.ttf");
  const bold = join(dir, "DejaVuSans-Bold.ttf");
  if (!existsSync(regular) || !existsSync(bold)) return;
  const okReg = GlobalFonts.registerFromPath(regular, "DejaVu Sans");
  const okBold = GlobalFonts.registerFromPath(bold, "DejaVu Sans Bold");
  if (okReg && okBold) dejavuFontsReady = true;
}

async function renderCanvasOverlayPng(args: {
  w: number;
  h: number;
  headline: string;
  sub: string;
  /** When set, overlay uses the listing site's webfont (best-effort @font-face download). */
  listingFonts: ResolvedListingFonts | null;
}): Promise<Buffer> {
  const { createCanvas, GlobalFonts } = await loadNapiCanvas();
  const { w, h, headline, sub, listingFonts } = args;

  let sans = "";
  let sansBold = "";
  let useListing = false;

  if (listingFonts?.regular) {
    const regKey = GlobalFonts.register(
      listingFonts.regular,
      listingFonts.canvasFamily,
    );
    if (regKey) {
      useListing = true;
      sans = `"${listingFonts.canvasFamily}"`;
      const sameBytes =
        listingFonts.bold &&
        listingFonts.regular.length === listingFonts.bold.length &&
        listingFonts.regular.equals(listingFonts.bold);
      if (listingFonts.bold && !sameBytes) {
        const bKey = GlobalFonts.register(
          listingFonts.bold,
          listingFonts.canvasFamilyBold,
        );
        sansBold = bKey ? `"${listingFonts.canvasFamilyBold}"` : sans;
      } else {
        sansBold = sans;
      }
    }
  }

  if (!useListing) {
    ensureDejaVuFonts(GlobalFonts);
    sans = dejavuFontsReady ? `"DejaVu Sans"` : "sans-serif";
    sansBold = dejavuFontsReady ? `"DejaVu Sans Bold"` : "sans-serif";
  }

  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.textBaseline = "alphabetic";

  if (headline.trim()) {
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 52px ${sansBold}`;
    ctx.fillText(headline, 48, h - 140, w - 96);
  }

  if (sub) {
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = `400 28px ${sans}`;
    ctx.fillText(sub, 48, h - 72, w - 96);
  }

  return canvas.toBuffer("image/png");
}

export async function renderCompositePng(input: {
  imageCandidates: (string | null | undefined)[];
  /**
   * When set, used as the exact URL try order (already ranked/deduped).
   * Skips re-sorting so callers can rotate heroes without losing order.
   */
  preRankedImageUrls?: string[] | null;
  /** Hero bytes from Supabase Storage (bypasses public URL fetch). */
  prefetchedHeroBuffer?: Buffer | null;
  productPageUrl?: string | null;
  /** @font-face URLs discovered at scrape (see `/api/scrape` metadata_json). */
  listingFontSources?: ListingFontSource[] | null;
  brief: CreativeBrief;
  templateId: string;
}): Promise<{ png: Buffer; debug: { usedFallback: boolean; usedImageUrl: string | null } }> {
  const dims =
    ratioMap[input.brief.aspect_ratio] ?? ratioMap["1:1"];
  const { w, h } = dims;

  const pageUrl = input.productPageUrl ?? null;

  let base: sharp.Sharp | null = null;
  let usedImageUrl: string | null = null;

  const heroBuf = input.prefetchedHeroBuffer;
  if (heroBuf?.length) {
    const ok = await validateRasterBuffer(heroBuf);
    if (ok) {
      try {
        base = sharp(heroBuf).resize(w, h, { fit: "cover" });
        usedImageUrl = "supabase:assets/hero.jpg";
      } catch {
        base = null;
      }
    }
  }

  if (!base) {
    const urls =
      input.preRankedImageUrls?.length
        ? input.preRankedImageUrls
        : orderedRankedAbsoluteImageUrls(input.imageCandidates, pageUrl);
    for (const url of urls) {
      if (scoreProductHeroImageUrl(url) < -55) continue;
      const ab = await fetchRemoteImageBuffer(url, pageUrl);
      if (!ab) continue;
      const buf = Buffer.from(ab);
      const ok = await validateRasterBuffer(buf);
      if (!ok) continue;
      try {
        const meta = await sharp(buf).metadata();
        const sw = meta.width ?? 0;
        const sh = meta.height ?? 0;
        const area = sw * sh;
        const sc = scoreProductHeroImageUrl(url);
        if (area > 0 && area < 70_000 && sc < 40) continue;
        if (sw > 0 && sh > 0 && sw < 220 && sh < 220 && sc < 55) continue;
        base = sharp(buf).resize(w, h, { fit: "cover" });
        usedImageUrl = url;
        break;
      } catch {
        continue;
      }
    }
  }

  const usedFallback = !base;
  if (!base) {
    base = fallbackBase(w, h);
  }

  const headlineRaw = asciiOverlayText(input.brief.overlay_copy.headline, 80);
  const subRaw = asciiOverlayText(input.brief.overlay_copy.subhead ?? "", 100);

  let listingFonts: ResolvedListingFonts | null = null;
  if (input.listingFontSources?.length && pageUrl) {
    const resolved = await resolveListingFontsForCanvas({
      sources: input.listingFontSources,
      productPageUrl: pageUrl,
    });
    if (resolved.regular) listingFonts = resolved;
  }

  const overlayPng = await renderCanvasOverlayPng({
    w,
    h,
    headline: headlineRaw,
    sub: subRaw,
    listingFonts,
  });

  const composed = await base
    .composite([{ input: overlayPng, left: 0, top: 0 }])
    .png()
    .toBuffer();

  return { png: composed, debug: { usedFallback, usedImageUrl } };
}
