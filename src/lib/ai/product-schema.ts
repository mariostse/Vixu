import { z } from "zod";

export const productJsonSchema = z.object({
  product_name: z.string(),
  brand: z.string(),
  category: z.string(),
  audience: z.string(),
  price: z.string(),
  currency: z.string(),
  key_features: z.array(z.string()),
  benefits: z.array(z.string()),
  materials: z.array(z.string()),
  colors: z.array(z.string()),
  use_cases: z.array(z.string()),
  claims: z.array(z.string()),
  proof_points: z.array(z.string()),
  style_keywords: z.array(z.string()),
  image_urls: z.array(z.string()),
  risks_or_missing_info: z.array(z.string()),
});

export const marketingAnglesSchema = z.object({
  angles: z.array(
    z.object({
      name: z.string(),
      audience: z.string(),
      hook: z.string(),
      core_message: z.string(),
      visual_direction: z.string(),
      recommended_channels: z.array(z.string()),
      CTA: z.string(),
      why_it_could_work: z.string(),
    }),
  ),
});

export const creativeBriefsSchema = z.object({
  briefs: z.array(
    z.object({
      format_type: z.string(),
      aspect_ratio: z.string(),
      concept_name: z.string(),
      composition: z.string(),
      background_style: z.string(),
      product_treatment: z.string(),
      overlay_copy: z.object({
        headline: z.string(),
        subhead: z.string().optional(),
      }),
      CTA_chip: z.string(),
      badge: z.string(),
      scene_description: z.string(),
      design_notes: z.string(),
    }),
  ),
});
