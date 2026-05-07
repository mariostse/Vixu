import "server-only";
import { createOpenAI } from "@ai-sdk/openai";
import { generateObject } from "ai";
import { z } from "zod";

/**
 * Uses GPT-4o-mini vision to identify which candidate image URLs show the
 * actual product (clean product photography, isolated shots, detail views)
 * vs lifestyle/model/banner/unrelated content.
 *
 * Returns the input URLs re-ordered with confirmed product images first.
 * Falls back gracefully — if vision fails the original order is preserved.
 */

const MAX_VISION_CANDIDATES = 8;

const resultSchema = z.object({
  product_image_urls: z
    .array(z.string())
    .describe(
      "URLs from the candidates array that show the actual product being sold — clean product shots, isolated views, detail/zoom images, colour variants of the product itself. Exclude: lifestyle/model/people shots, banners, decorative backgrounds, packaging shots without the product, UI chrome, social proof images.",
    ),
  reasoning: z
    .string()
    .optional()
    .describe("Brief explanation of decisions (for debugging)."),
});

export async function rankImagesByVision(
  candidates: readonly string[],
  productContext: { name: string; brand: string; category: string },
): Promise<string[]> {
  if (!candidates.length) return [];
  if (!process.env.OPENAI_API_KEY) return [...candidates];

  const batch = candidates.slice(0, MAX_VISION_CANDIDATES);

  const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY });

  type ContentPart =
    | { type: "text"; text: string }
    | { type: "image"; image: URL };

  const content: ContentPart[] = [
    {
      type: "text",
      text: [
        `Product: "${productContext.name}" by ${productContext.brand} (${productContext.category}).`,
        "",
        "Below are candidate image URLs scraped from the product page.",
        "Identify which ones are genuine product images — clean product photography, isolated or studio shots, detail or zoom views, or different colour/variant photos of the same product.",
        "Exclude: lifestyle or model photos, people wearing or using the product in scene, promotional banners, decorative backgrounds, packaging or box-only shots (unless product is visible), UI elements.",
        "",
        "Return only the URLs that are product images, in order from most useful (cleanest isolated shot) to least useful.",
        "",
        "Candidate URLs:",
        ...batch.map((u, i) => `${i + 1}. ${u}`),
      ].join("\n"),
    },
    ...batch.flatMap<ContentPart>((u) => {
      try {
        return [{ type: "image" as const, image: new URL(u) }];
      } catch {
        return [];
      }
    }),
  ];

  try {
    const { object } = await generateObject({
      model: openai("gpt-4o-mini"),
      schema: resultSchema,
      messages: [{ role: "user", content }],
    });

    const confirmed = new Set(
      (object.product_image_urls ?? []).map((u: string) => u.trim()),
    );

    // Put confirmed product images first (in their returned order),
    // then append any remaining candidates that weren't in the batch.
    const orderedConfirmed = (object.product_image_urls ?? []).filter((u: string) =>
      batch.some((b) => b === u.trim() || b.includes(u.trim()) || u.trim().includes(b)),
    );

    const rest = candidates
      .slice(0, MAX_VISION_CANDIDATES)
      .filter((u) => !confirmed.has(u) && !orderedConfirmed.includes(u));

    const tail = candidates.slice(MAX_VISION_CANDIDATES);

    return [...orderedConfirmed, ...rest, ...tail];
  } catch {
    // Vision call failed — return unchanged
    return [...candidates];
  }
}
