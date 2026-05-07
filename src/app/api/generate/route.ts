import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertProjectOwned } from "@/lib/db/project-access";
import { generateProductBriefs, imagePromptFromBrief } from "@/lib/ai/llm";
import { PRODUCT_BRIEF_DEDUPE_ANGLE_ID } from "@/lib/ai/product-brief-scope";
import type { ProductJson } from "@/types/database";
import { renderCompositePng } from "@/lib/export/composite";
import { parseListingFontSourcesFromMetadata } from "@/lib/fonts/resolve-listing-fonts-for-canvas";
import {
  applyListingImageAllowlist,
  parseSelectedListingImageUrls,
} from "@/lib/images/listing-image-selection";
import { imageUrlsFromProductSnapshot } from "@/lib/images/snapshot-candidates";
import {
  orderedRankedAbsoluteImageUrls,
  rotateAbsoluteImageUrlOrder,
} from "@/lib/images/product-image";
import { createServiceClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { sanitiseError } from "@/lib/security/sanitise-error";
import { logEvent } from "@/lib/analytics";
import type { StudioState } from "@/types/database";
import { clientIpFromRequest } from "@/lib/security/client-ip";

function generationDedupeKey(args: {
  angleId: string;
  imageSlot: number;
  aspectRatio: string;
  templateId: string;
  includeItemTitle: boolean;
}): string {
  return [
    args.angleId,
    String(args.imageSlot),
    args.aspectRatio,
    args.templateId,
    args.includeItemTitle ? "1" : "0",
  ].join("|");
}

const bodySchema = z.object({
  projectId: z.string().uuid(),
  templateId: z.enum(["clean", "bold", "luxury"]).default("clean"),
});

/** Node + long budget: many composites and LLM calls (kept under duplicate slot work). */
export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: Request) {
  const ip = clientIpFromRequest(request);
  const rl = rateLimit(`generate:${ip}`, 10, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests", retryAfter: rl.retryAfter },
      { status: 429 },
    );
  }

  const json = await request.json().catch(() => null);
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

  const { data: project } = await supabase
    .from("projects")
    .select("brand_tone, product_title, source_url")
    .eq("id", parsed.data.projectId)
    .single();

  const { data: snap } = await supabase
    .from("product_snapshots")
    .select("product_json, hero_image_url, gallery_urls, gallery_json, metadata_json")
    .eq("project_id", parsed.data.projectId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const productJson = snap?.product_json as ProductJson | null;
  if (!productJson) {
    return NextResponse.json(
      { error: "Missing product data" },
      { status: 400 },
    );
  }

  const imageCandidates = imageUrlsFromProductSnapshot({
    hero_image_url: snap?.hero_image_url,
    product_image_urls: productJson.image_urls,
    variant_image_urls: productJson.variant_image_urls,
    gallery_urls: snap?.gallery_urls,
    gallery_json: snap?.gallery_json,
  });
  const brandTone = project?.brand_tone ?? "clean";
  const productPageUrl = access.project?.source_url ?? null;
  const rankedFull = orderedRankedAbsoluteImageUrls(
    imageCandidates,
    productPageUrl,
  );
  const rankedUrls = applyListingImageAllowlist(
    rankedFull,
    parseSelectedListingImageUrls(
      (snap as { metadata_json?: unknown } | null)?.metadata_json,
    ),
  );
  const listingFontSources = parseListingFontSourcesFromMetadata(
    (snap as { metadata_json?: unknown } | null)?.metadata_json,
  );

  await supabase
    .from("projects")
    .update({ status: "generating" })
    .eq("id", parsed.data.projectId);

  let admin: ReturnType<typeof createServiceClient> | null = null;
  try {
    admin = createServiceClient();
  } catch {
    admin = null;
  }

  let prefetchedHeroBuffer: Buffer | null = null;
  if (admin) {
    const heroPath = `${user.id}/${parsed.data.projectId}/hero.jpg`;
    const { data: blob, error } = await admin.storage
      .from("assets")
      .download(heroPath);
    if (!error && blob) {
      const ab = await blob.arrayBuffer();
      if (ab.byteLength >= 256) {
        prefetchedHeroBuffer = Buffer.from(ab);
      }
    }
  }

  const includeItemTitle = false;
  const prefetchForComposite =
    rankedUrls.length <= 1 ? prefetchedHeroBuffer : null;

  const created: {
    generationId: string;
    assetId: string;
    fileUrl: string;
    render: { usedFallback: boolean; usedImageUrl: string | null };
  }[] = [];

  const { data: existingCompleted } = await supabase
    .from("generations")
    .select("studio_json")
    .eq("project_id", parsed.data.projectId)
    .eq("status", "completed");

  const seenDedupeKeys = new Set<string>();
  for (const row of existingCompleted ?? []) {
    const key = (row.studio_json as StudioState | null)?.dedupeKey;
    if (key) seenDedupeKeys.add(key);
  }

  let skippedDuplicates = 0;

  try {
    const briefs = await generateProductBriefs(productJson, brandTone);

    /** Image prompt depends only on the brief, not the listing slot — avoid N× duplicate LLM calls. */
    const imagePrompts = await Promise.all(
      briefs.map((b) =>
        imagePromptFromBrief({
          concept_name: b.concept_name,
          scene_description: b.scene_description,
          composition: b.composition,
          background_style: b.background_style,
          product_treatment: b.product_treatment,
          overlay_copy: b.overlay_copy,
        }),
      ),
    );

    const nRanked = Math.max(1, rankedUrls.length);
    const slotCount = nRanked;

    for (let slot = 0; slot < slotCount; slot++) {
      const preRankedImageUrls = rotateAbsoluteImageUrlOrder(
        rankedUrls,
        slot,
      );

      for (let bi = 0; bi < briefs.length; bi++) {
        const brief = briefs[bi]!;
        const dedupeKey = generationDedupeKey({
          angleId: PRODUCT_BRIEF_DEDUPE_ANGLE_ID,
          imageSlot: slot,
          aspectRatio: brief.aspect_ratio,
          templateId: parsed.data.templateId,
          includeItemTitle,
        });
        if (seenDedupeKeys.has(dedupeKey)) {
          skippedDuplicates += 1;
          continue;
        }

        const prompt = (imagePrompts[bi] ?? "").trim();

        const overlayHeadline = "";
        const briefForComposite = {
          ...brief,
          overlay_copy: {
            headline: overlayHeadline,
            subhead: "",
          },
        };

        const { data: gen, error: genErr } = await supabase
          .from("generations")
          .insert({
            project_id: parsed.data.projectId,
            type: brief.format_type,
            platform: "instagram",
            aspect_ratio: brief.aspect_ratio,
            concept_name: brief.concept_name,
            prompt_json: { brief, imagePrompt: prompt },
            status: "processing",
            angle_name: null,
            studio_json: {
              headline: overlayHeadline,
              subheadline: "",
              cta: brief.CTA_chip,
              badge: brief.badge,
              templateId: parsed.data.templateId,
              includeItemTitle,
              dedupeKey,
            },
          })
          .select("id")
          .single();

        if (genErr || !gen) {
          throw new Error(genErr?.message ?? "generation insert failed");
        }

        const rendered = await renderCompositePng({
          imageCandidates,
          preRankedImageUrls,
          prefetchedHeroBuffer: prefetchForComposite,
          productPageUrl,
          listingFontSources,
          brief: briefForComposite,
          templateId: parsed.data.templateId,
        });

        let fileUrl = "";
        const path = `${user.id}/${parsed.data.projectId}/${gen.id}.png`;

        if (admin) {
          const { error: upErr } = await admin.storage
            .from("assets")
            .upload(path, rendered.png, {
              contentType: "image/png",
              upsert: true,
            });
          if (!upErr) {
            const { data: pub } = admin.storage.from("assets").getPublicUrl(path);
            fileUrl = pub.publicUrl;
          }
        }

        if (!fileUrl) {
          fileUrl = `data:image/png;base64,${rendered.png.toString("base64")}`;
        }

        const { data: asset, error: assetErr } = await supabase
          .from("assets")
          .insert({
            generation_id: gen.id,
            kind: "image",
            file_url: fileUrl,
            width: widthForRatio(brief.aspect_ratio),
            height: heightForRatio(brief.aspect_ratio),
            metadata_json: {
              templateId: parsed.data.templateId,
              render: rendered.debug,
            },
          })
          .select("id")
          .single();

        if (assetErr || !asset) {
          throw new Error(assetErr?.message ?? "asset insert failed");
        }

        await supabase
          .from("generations")
          .update({ status: "completed" })
          .eq("id", gen.id);

        created.push({
          generationId: gen.id,
          assetId: asset.id,
          fileUrl,
          render: rendered.debug,
        });
        seenDedupeKeys.add(dedupeKey);
      }
    }

    await supabase
      .from("projects")
      .update({ status: "completed" })
      .eq("id", parsed.data.projectId);

    void logEvent(
      "generate_success",
      {
        projectId: parsed.data.projectId,
        count: created.length,
        skippedDuplicates,
      },
      {
        userId: user.id,
        workspaceId: access.project.workspace_id,
        projectId: parsed.data.projectId,
      },
    );
    return NextResponse.json({
      ok: true,
      created,
      skippedDuplicates,
    });
  } catch (e) {
    const message = sanitiseError(e, "Generation failed. Please try again.");
    await supabase
      .from("projects")
      .update({ status: "failed" })
      .eq("id", parsed.data.projectId);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function widthForRatio(r: string): number {
  if (r === "16:9") return 1920;
  return 1080;
}

function heightForRatio(r: string): number {
  if (r === "4:5") return 1350;
  if (r === "9:16") return 1920;
  if (r === "16:9") return 1080;
  return 1080;
}
