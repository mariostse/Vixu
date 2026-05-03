import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertProjectOwned } from "@/lib/db/project-access";
import { scrapeWithFallback } from "@/lib/scrape";
import { extractProductJson } from "@/lib/ai/llm";
import { rateLimit } from "@/lib/rate-limit";
import { logEvent } from "@/lib/analytics";
import { createServiceClient } from "@/lib/supabase/admin";
import { discoverListingFontSources } from "@/lib/fonts/extract-listing-fonts";
import { fetchListingHtml } from "@/lib/fonts/fetch-listing-html";
import type { ListingFontSource } from "@/lib/fonts/listing-font-types";
import { firstFetchableImageBuffer } from "@/lib/images/product-image";

/** Node runtime + long budget: scrape + LLM + optional hero (sharp) can exceed edge defaults. */
export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({
  projectId: z.string().uuid(),
});

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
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
    const scrape = await scrapeWithFallback(projectRow.source_url);
    const productJson = await extractProductJson(scrape);

    const gallery = scrape.imageUrls;

    // Best-effort: persist a hero image into our public Supabase bucket to avoid hotlink-protected CDNs.
    let persistedHeroUrl: string | null = null;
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
      if (hit) {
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
        if (!upErr) {
          const { data: pub } = admin.storage.from("assets").getPublicUrl(path);
          persistedHeroUrl = pub.publicUrl;
        }
      }
    } catch {
      persistedHeroUrl = null;
    }

    let listingFontSources: ListingFontSource[] = [];
    try {
      const html =
        scrape.rawHtml?.slice(0, 1_200_000) ??
        (await fetchListingHtml(projectRow.source_url));
      if (html) {
        listingFontSources = await discoverListingFontSources(
          html,
          projectRow.source_url,
        );
      }
    } catch {
      listingFontSources = [];
    }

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
    const message = e instanceof Error ? e.message : "Scrape failed";
    await supabase
      .from("projects")
      .update({ status: "failed" })
      .eq("id", parsed.data.projectId);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
