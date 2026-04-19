import sharp from "sharp";
import type {
  ImageQAIssue,
  ImageQARecommendation,
  ImageQAResult,
} from "@/lib/media/types";

const DEFAULT_RESULT: ImageQAResult = {
  score: 70,
  issues: [],
  recommendation: "use_as_is",
  error: true,
};

function lumaAt(
  data: Buffer,
  width: number,
  channels: number,
  x: number,
  y: number,
): number {
  const i = (y * width + x) * channels;
  const r = data[i] ?? 0;
  const g = data[i + 1] ?? 0;
  const b = data[i + 2] ?? 0;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function meanStd(samples: number[]): { mean: number; std: number } {
  if (samples.length === 0) return { mean: 0, std: 0 };
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const v =
    samples.reduce((s, x) => s + (x - mean) * (x - mean), 0) / samples.length;
  return { mean, std: Math.sqrt(v) };
}

function recommendationFromScore(score: number): ImageQARecommendation {
  if (score >= 75) return "use_as_is";
  if (score >= 50) return "suggest_enhancement";
  return "require_enhancement";
}

/**
 * Scores a raster image buffer for listing/ad suitability. Never throws.
 */
export async function scoreImageFromBuffer(
  buffer: Buffer,
): Promise<ImageQAResult> {
  try {
    if (!buffer?.length || buffer.length < 256) {
      return { ...DEFAULT_RESULT, error: true };
    }

    const meta = await sharp(buffer).metadata();
    const w = meta.width ?? 0;
    const h = meta.height ?? 0;
    if (w < 2 || h < 2) {
      return { ...DEFAULT_RESULT, error: true };
    }

    const issues: ImageQAIssue[] = [];
    let score = 100;

    if (w < 800 || h < 800) {
      issues.push({
        id: "resolution",
        label: "Low resolution",
        severity: "warning",
        suggestion:
          "Image is below 800×800 pixels; upscaling or a higher-res source helps sharper creatives.",
      });
      score -= 18;
    }

    const ar = w / h;
    const arOk = ar >= 0.85 && ar <= 1.15;
    if (!arOk) {
      issues.push({
        id: "aspect_ratio",
        label: "Non-square aspect ratio",
        severity: "warning",
        suggestion:
          "Square-ish product shots (near 1:1) often composite more predictably for social formats.",
      });
      score -= 8;
    }

    const { data, info } = await sharp(buffer)
      .resize(320, 320, { fit: "inside", withoutEnlargement: false })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const tw = info.width;
    const th = info.height;
    const ch = info.channels;
    if (tw < 4 || th < 4 || ch < 3) {
      return { ...DEFAULT_RESULT, error: true };
    }

    const lumas: number[] = [];
    const borderSamples: number[] = [];
    const strip = Math.max(2, Math.floor(Math.min(tw, th) * 0.04));

    for (let y = 0; y < th; y++) {
      for (let x = 0; x < tw; x++) {
        const L = lumaAt(data, tw, ch, x, y);
        lumas.push(L);
        if (
          x < strip ||
          x >= tw - strip ||
          y < strip ||
          y >= th - strip
        ) {
          borderSamples.push(L);
        }
      }
    }

    const { mean: meanL } = meanStd(lumas);
    if (meanL < 80) {
      issues.push({
        id: "brightness_dark",
        label: "Image is quite dark",
        severity: "warning",
        suggestion:
          "Brighten the product photo so details survive gradient overlays.",
      });
      score -= 12;
    } else if (meanL > 220) {
      issues.push({
        id: "brightness_bright",
        label: "Image may be overexposed",
        severity: "warning",
        suggestion:
          "Slightly reduce exposure so highlights do not clip on export.",
      });
      score -= 10;
    }

    const { std: borderStd } = meanStd(borderSamples);
    if (borderStd > 42) {
      issues.push({
        id: "background_complexity",
        label: "Busy border / background",
        severity: "warning",
        suggestion:
          "A cleaner background (e.g. removed in Photoroom) keeps focus on the product.",
      });
      score -= 15;
    }

    score = Math.max(0, Math.min(100, Math.round(score)));
    const recommendation = recommendationFromScore(score);

    return {
      score,
      issues,
      recommendation,
      error: false,
    };
  } catch {
    return { ...DEFAULT_RESULT, error: true };
  }
}
