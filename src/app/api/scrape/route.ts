import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertProjectOwned } from "@/lib/db/project-access";
import { scrapeWithFallback } from "@/lib/scrape";
import { extractProductJson } from "@/lib/ai/llm";
import { rateLimit } from "@/lib/rate-limit";
import { logEvent } from "@/lib/analytics";
import { createServiceClient } from "@/lib/supabase/admin";
import { clientIpFromRequest } from "@/lib/security/client-ip";
import { assertUrlSafeForServerSideFetch } from "@/lib/security/safe-server-fetch-url";
import { sanitiseError } from "@/lib/security/sanitise-error";
import { discoverListingFontSources } from "@/lib/fonts/extract-listing-fonts";
import { fetchListingHtml } from "@/lib/fonts/fetch-listing-html";
import type { ListingFontSource } from "@/lib/fonts/listing-font-types";
import { firstFetchableImageBuffer } from "@/lib/images/product-image-fetch";
import { rankImagesByVision } from "@/lib/images/vision-rank";
import { rankAbsoluteImageUrls } from "@/lib/images/rank-product-image-urls";

/** Node runtime + long budget: scrape + LLM + optional hero (sharp) can exceed edge defaults. */
export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({
  projectId: z.string().uuid(),
});

export async function POST(request: Request) {
  const ip = clientIpFromRequest(request);
  const rl = rateLimit(`scrape:${ip}`, 20, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests", retryAfter: rl.retryAfter },
      { status: 429 },
    );
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const access = await assertProjectOwned(
    supabase,
    parsed.data.projectId,
    user.id,
  );
  if (access.error || !access.project) {
    return NextResponse.json({ error: access.error }, { status: 403 });
  }

  const { data: projectRow } = await supabase
    .from("projects")
    .select("source_url")
    .eq("id", parsed.data.projectId)
    .single();

  if (!projectRow?.source_url) {
    return NextResponse.json({ error: "Missing URL" }, { status: 400 });
  }

  await supabase
    .from("projects")
    .update({ status: "scraping" })
    .eq("id", parsed.data.projectId);

  try {
    await assertUrlSafeForServerSideFetch(projectRow.source_url);
  } catch {
    await supabase
      .from("projects")
      .update({ status: "failed" })
      .eq("id", parsed.data.projectId);
    return NextResponse.json(
      { error: "That URL is not allowed or could not be validated for scraping." },
      { status: 400 },
    );
  }

  try {
    const scrape = await scrapeWithFallback(projectRow.source_url);
    
    // Detect common block/access-denied pages (check title AND body text)
    const titleLower = scrape.title.toLowerCase();
    const bodySnippet = scrape.visibleText.slice(0, 2000).toLowerCase();
    const BLOCK_PHRASES = [
      "access denied",
      "403 forbidden",
      "bot check",
      "captcha",
      "robot check",
      "enable javascript",
      "enable cookies",
      "verify you are human",
      "verify that you are not a robot",
      "unable to give you access",
      "we can't let you access",
      "please verify you",
      "ddos protection",
      "cloudflare ray id",
      "attention required",
      "checking your browser",
      "just a moment",
    ];
    const isBlocked =
      BLOCK_PHRASES.some((p) => titleLower.includes(p)) ||
      BLOCK_PHRASES.some((p) => bodySnippet.includes(p)) ||
      (scrape.visibleText.length < 300 && scrape.imageUrls.length === 0);

    if (isBlocked) {
      throw new Error(
        "This website blocked automated access (bot protection is active). Try entering the product details manually using the JSON template below.",
      );
    }
    
    const productJson = await extractProductJson(scrape);

    // URL-rank all candidates, then use vision to confirm true product images.
    const urlRankedCandidates = rankAbsoluteImageUrls([
      ...productJson.image_urls,
      ...scrape.imageUrls,
    ]);

    const visionRankedImages = await rankImagesByVision(urlRankedCandidates, {
      name: productJson.product_name,
      brand: productJson.brand,
      category: productJson.category,
    });

    // Replace image list with vision-confirmed order; keep variant URLs as-is.
    productJson.image_urls = visionRankedImages.slice(0, 20);

    const gallery = visionRankedImages;

    const [persistedHeroUrl, listingFontSources] = await Promise.all([
      (async (): Promise<string | null> => {
        try {
          const admin = createServiceClient();
          const hit = await firstFetchableImageBuffer({
            imageCandidates: [
              productJson.image_urls[0],
              scrape.imageUrls[0],
              ...productJson.image_urls.slice(1, 8),
              ...scrape.imageUrls.slice(1, 8),
            ],
            productPageUrl: projectRow.source_url,
          });
          if (!hit) return null;
          const sharp = (await import("sharp")).default;
          const jpg = await sharp(hit.bytes)
            .rotate()
            .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
            .jpeg({ quality: 86, mozjpeg: true })
            .toBuffer();
          const path = `${user.id}/${parsed.data.projectId}/hero.jpg`;
          const { error: upErr } = await admin.storage.from("assets").upload(path, jpg, {
            contentType: "image/jpeg",
            upsert: true,
          });
          if (upErr) return null;
          const { data: pub } = admin.storage.from("assets").getPublicUrl(path);
          return pub.publicUrl;
        } catch {
          return null;
        }
      })(),
      (async (): Promise<ListingFontSource[]> => {
        try {
          const html =
            scrape.rawHtml?.slice(0, 1_200_000) ??
            (await fetchListingHtml(projectRow.source_url));
          if (!html) return [];
          return await discoverListingFontSources(html, projectRow.source_url);
        } catch {
          return [];
        }
      })(),
    ]);

    const { error: insErr } = await supabase.from("product_snapshots").insert({
      project_id: parsed.data.projectId,
      raw_html: scrape.rawHtml?.slice(0, 500_000) ?? null,
      raw_markdown: scrape.rawMarkdown ?? scrape.visibleText,
      extracted_text: scrape.visibleText.slice(0, 100_000),
      product_json: productJson,
      hero_image_url:
        persistedHeroUrl ?? productJson.image_urls[0] ?? scrape.imageUrls[0] ?? null,
      gallery_json: gallery,
      gallery_urls: gallery,
      price_text: scrape.priceCandidates[0] ?? productJson.price ?? null,
      currency: productJson.currency || null,
      scrape_provider: scrape.provider ?? "jina",
      scrape_status: "ok",
      extraction_status: "ok",
      scraped_at: new Date().toISOString(),
      extracted_at: new Date().toISOString(),
      metadata_json: {
        title: scrape.title,
        metaDescription: scrape.metaDescription,
        listingFontSources: listingFontSources.slice(0, 12),
      },
    });

    if (insErr) {
      throw new Error(insErr.message);
    }

    await supabase
      .from("projects")
      .update({
        product_title: productJson.product_name,
        status: "ready",
      })
      .eq("id", parsed.data.projectId);

    void logEvent(
      "scrape_success",
      { projectId: parsed.data.projectId },
      {
        userId: user.id,
        workspaceId: access.project.workspace_id,
        projectId: parsed.data.projectId,
      },
    );
    return NextResponse.json({ ok: true, product: productJson });
  } catch (e) {
    const message = sanitiseError(e, "Scrape failed. Please try again.");
    await supabase
      .from("projects")
      .update({ status: "failed" })
      .eq("id", parsed.data.projectId);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
