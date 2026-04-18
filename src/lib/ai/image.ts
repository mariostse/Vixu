/**
 * Image generation — fal.ai primary, Together AI fallback (technical spec).
 * Requires FAL_KEY / TOGETHER_API_KEY when used.
 */

import { env } from "@/lib/env";

const sizeMap: Record<string, { width: number; height: number }> = {
  "1:1": { width: 1024, height: 1024 },
  "4:5": { width: 1024, height: 1280 },
  "9:16": { width: 768, height: 1344 },
  "16:9": { width: 1344, height: 768 },
  "3:2": { width: 1152, height: 768 },
};

export function aspectRatioToSize(ratio: string) {
  return sizeMap[ratio] ?? sizeMap["1:1"];
}

/** Placeholder — install @fal-ai/serverless-client and wire queue + webhook for production. */
export async function generateImageFal(
  _prompt: string,
  _aspectRatio: string,
): Promise<{ url: string } | null> {
  if (!env.falKey()) return null;
  return null;
}

export async function generateImageTogether(
  _prompt: string,
  _width: number,
  _height: number,
): Promise<{ b64: string } | null> {
  if (!env.togetherApiKey()) return null;
  return null;
}
