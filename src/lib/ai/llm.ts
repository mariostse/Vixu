import { createOpenAI } from "@ai-sdk/openai";
import { generateObject, generateText } from "ai";
import { EXTRACT_SYSTEM } from "@/prompts/extract-product";
import { ANGLES_SYSTEM } from "@/prompts/marketing-angles";
import { BRIEF_SYSTEM } from "@/prompts/creative-brief";
import { IMAGE_PROMPT_SYSTEM } from "@/prompts/image-prompt";
import {
  creativeBriefsSchema,
  marketingAnglesSchema,
  productJsonSchema,
} from "@/lib/ai/product-schema";
import type { ScrapeResult } from "@/lib/scrape/types";
import type { ProductJson } from "@/types/database";
import { randomUUID } from "crypto";

const openai = createOpenAI({
  apiKey: process.env.OPENAI_API_KEY ?? "",
});

function hasKey() {
  return Boolean(process.env.OPENAI_API_KEY);
}

export async function extractProductJson(
  scrape: ScrapeResult,
): Promise<ProductJson> {
  if (!hasKey()) {
    return mockProduct(scrape);
  }

  const userContent = [
    `URL: ${scrape.url}`,
    `Title: ${scrape.title}`,
    `Meta: ${scrape.metaDescription}`,
    `Visible text excerpt:\n${scrape.visibleText.slice(0, 12_000)}`,
    `Candidate images:\n${scrape.imageUrls.slice(0, 20).join("\n")}`,
    `Price candidates: ${scrape.priceCandidates.join(", ")}`,
  ].join("\n\n");

  const { object } = await generateObject({
    model: openai("gpt-4o-mini"),
    schema: productJsonSchema,
    system: EXTRACT_SYSTEM,
    prompt: userContent,
  });

  const mergedImages = [
    ...new Set([...object.image_urls, ...scrape.imageUrls]),
  ].slice(0, 30);

  return { ...object, image_urls: mergedImages };
}

export async function generateAngles(product: ProductJson) {
  if (!hasKey()) {
    return mockAngles(product);
  }

  const { object } = await generateObject({
    model: openai("gpt-4o-mini"),
    schema: marketingAnglesSchema,
    system: ANGLES_SYSTEM,
    prompt: JSON.stringify(product),
  });

  return object.angles.map((a) => ({ ...a, id: randomUUID() }));
}

export async function generateBriefsForAngle(
  product: ProductJson,
  angle: {
    name: string;
    audience: string;
    hook: string;
    core_message: string;
    visual_direction: string;
    recommended_channels: string[];
    CTA: string;
    why_it_could_work: string;
  },
  brandTone: string,
) {
  if (!hasKey()) {
    return mockBriefs(product, angle.name);
  }

  const { object } = await generateObject({
    model: openai("gpt-4o-mini"),
    schema: creativeBriefsSchema,
    system: BRIEF_SYSTEM,
    prompt: JSON.stringify({
      product,
      angle,
      brand_tone: brandTone,
    }),
  });

  return object.briefs;
}

export async function imagePromptFromBrief(brief: {
  concept_name: string;
  scene_description: string;
  composition: string;
  background_style: string;
  product_treatment: string;
  overlay_copy: { headline: string; subhead?: string };
}) {
  if (!hasKey()) {
    return `${brief.concept_name}. ${brief.scene_description}. ${brief.composition}.`;
  }

  const { text } = await generateText({
    model: openai("gpt-4o-mini"),
    system: IMAGE_PROMPT_SYSTEM,
    prompt: JSON.stringify(brief),
  });

  return text.trim();
}

function mockProduct(scrape: ScrapeResult): ProductJson {
  return {
    product_name: scrape.title || "Unknown product",
    brand: "",
    category: "",
    audience: "Online shoppers",
    price: scrape.priceCandidates[0] ?? "",
    currency: "USD",
    key_features: scrape.bulletPoints.slice(0, 5),
    benefits: scrape.bulletPoints.slice(0, 5),
    materials: [],
    colors: [],
    use_cases: ["Everyday use"],
    claims: [],
    proof_points: [],
    style_keywords: ["clean", "modern"],
    image_urls: scrape.imageUrls.slice(0, 12),
    risks_or_missing_info: hasKey()
      ? []
      : ["No OPENAI_API_KEY — using mock extraction."],
  };
}

function mockAngles(product: ProductJson) {
  const base = product.product_name || "This product";
  const templates = [
    "Premium",
    "Problem/solution",
    "Giftable",
    "Everyday convenience",
    "Performance",
    "Seasonal",
    "Minimal product-first",
    "Social proof",
  ];
  return templates.map((name, i) => ({
    id: randomUUID(),
    name,
    audience: product.audience,
    hook: `${base} — ${name.toLowerCase()} angle`,
    core_message: product.benefits[0] ?? product.key_features[0] ?? "Quality you can trust.",
    visual_direction: "Clean studio lighting, product-forward hero.",
    recommended_channels: ["instagram", "facebook"],
    CTA: "Shop now",
    why_it_could_work: "Clear benefit and strong product focus.",
  }));
}

function mockBriefs(product: ProductJson, angleName: string) {
  const ratios = ["1:1", "4:5", "9:16", "16:9"] as const;
  return ratios.map((aspect_ratio, i) => ({
    format_type: i < 2 ? "listing" : "ad",
    aspect_ratio,
    concept_name: `${product.product_name} — ${angleName} ${i + 1}`,
    composition: "Centered product hero with headline band.",
    background_style: "Soft neutral gradient",
    product_treatment: "Crisp edges, subtle shadow",
    overlay_copy: {
      headline: product.product_name,
      subhead: product.benefits[0],
    },
    CTA_chip: "Shop",
    badge: "New",
    scene_description: "Professional product shot on neutral background.",
    design_notes: "Keep text high contrast.",
  }));
}