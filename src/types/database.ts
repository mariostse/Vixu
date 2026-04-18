export type ProjectStatus =
  | "draft"
  | "scraping"
  | "extracting"
  | "ready"
  | "generating"
  | "completed"
  | "failed";

export type GenerationStatus = "queued" | "processing" | "completed" | "failed";

export type BrandTone =
  | "minimal"
  | "premium"
  | "playful"
  | "bold"
  | "luxury"
  | "clean";

export type OutputType = "ads" | "social_posts" | "listings";

export type PlatformPreset =
  | "instagram"
  | "facebook"
  | "tiktok"
  | "amazon"
  | "shopify"
  | "pinterest"
  | "google_display";

export interface ProductJson {
  product_name: string;
  brand: string;
  category: string;
  audience: string;
  price: string;
  currency: string;
  key_features: string[];
  benefits: string[];
  materials: string[];
  colors: string[];
  use_cases: string[];
  claims: string[];
  proof_points: string[];
  style_keywords: string[];
  image_urls: string[];
  risks_or_missing_info: string[];
}

export interface MarketingAngle {
  id: string;
  name: string;
  audience: string;
  hook: string;
  core_message: string;
  visual_direction: string;
  recommended_channels: string[];
  CTA: string;
  why_it_could_work: string;
}

export interface CreativeBrief {
  format_type: string;
  aspect_ratio: string;
  concept_name: string;
  composition: string;
  background_style: string;
  product_treatment: string;
  overlay_copy: { headline: string; subhead?: string };
  CTA_chip: string;
  badge: string;
  scene_description: string;
  design_notes: string;
}

export interface StudioState {
  headline: string;
  subheadline: string;
  cta: string;
  badge: string;
  templateId: string;
}
