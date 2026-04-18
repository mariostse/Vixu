import { z } from "zod";

export const outputTypesSchema = z.array(
  z.enum(["ads", "social_posts", "listings"]),
);
export const platformsSchema = z.array(
  z.enum([
    "instagram",
    "facebook",
    "tiktok",
    "amazon",
    "shopify",
    "pinterest",
    "google_display",
  ]),
);
export const brandToneSchema = z.enum([
  "minimal",
  "premium",
  "playful",
  "bold",
  "luxury",
  "clean",
]);

export const newProjectSchema = z.object({
  sourceUrl: z.string().url("Enter a valid URL"),
  outputTypes: outputTypesSchema.min(1, "Select at least one output type"),
  platforms: platformsSchema.min(1, "Select at least one platform"),
  brandTone: brandToneSchema,
});

export type NewProjectInput = z.infer<typeof newProjectSchema>;

export const brandKitSchema = z.object({
  brandName: z.string().optional(),
  primaryColor: z.string().optional(),
  secondaryColor: z.string().optional(),
  fontHeading: z.string().optional(),
  fontBody: z.string().optional(),
  logoUrl: z.string().url().optional().or(z.literal("")),
  tone: brandToneSchema,
  notes: z.string().optional(),
});

export type BrandKitInput = z.infer<typeof brandKitSchema>;
