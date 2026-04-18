import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertProjectOwned } from "@/lib/db/project-access";
import type { CreativeBrief, ProductJson } from "@/types/database";
import type { StudioState } from "@/types/database";
import { renderCompositePng } from "@/lib/export/composite";
import { parseListingFontSourcesFromMetadata } from "@/lib/fonts/resolve-listing-fonts-for-canvas";
import { imageUrlsFromProductSnapshot } from "@/lib/images/snapshot-candidates";
import { displayProductTitleForGeneration } from "@/lib/text/product-title";
import { createServiceClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({
  generationId: z.string().uuid(),
});

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = rateLimit(`regen:${ip}`, 30, 60_000);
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

  const { data: gen } = await supabase
    .from("generations")
    .select("id, project_id, prompt_json, studio_json")
    .eq("id", parsed.data.generationId)
    .maybeSingle();

  if (!gen) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const access = await assertProjectOwned(supabase, gen.project_id, user.id);
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: 403 });
  }

  const { data: assetRow } = await supabase
    .from("assets")
    .select("id, metadata_json")
    .eq("generation_id", gen.id)
    .limit(1)
    .maybeSingle();

  const promptJson = gen.prompt_json as { brief?: CreativeBrief } | null;
  const brief = promptJson?.brief;
  if (!brief) {
    return NextResponse.json({ error: "Missing brief" }, { status: 400 });
  }

  const studio = gen.studio_json as StudioState | null;

  const { data: snap } = await supabase
    .from("product_snapshots")
    .select(
      "hero_image_url, product_json, gallery_urls, gallery_json, metadata_json",
    )
    .eq("project_id", gen.project_id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: projRow } = await supabase
    .from("projects")
    .select("source_url, product_title")
    .eq("id", gen.project_id)
    .maybeSingle();

  const productJson = snap?.product_json as ProductJson | null;
  const displayTitle = displayProductTitleForGeneration({
    productName: productJson?.product_name ?? "",
    projectProductTitle: projRow?.product_title ?? null,
    sourceUrl: projRow?.source_url ?? null,
  });
  const showItemTitle = studio?.includeItemTitle ?? true;
  const merged: CreativeBrief = {
    ...brief,
    overlay_copy: {
      headline: showItemTitle ? displayTitle : "",
      subhead: "",
    },
    CTA_chip: studio?.cta ?? brief.CTA_chip,
    badge: studio?.badge ?? brief.badge,
  };
  const imageCandidates = imageUrlsFromProductSnapshot({
    hero_image_url: snap?.hero_image_url,
    product_image_urls: productJson?.image_urls,
    variant_image_urls: productJson?.variant_image_urls,
    gallery_urls: snap?.gallery_urls,
    gallery_json: snap?.gallery_json,
  });
  const listingFontSources = parseListingFontSourcesFromMetadata(
    snap?.metadata_json,
  );

  let admin: ReturnType<typeof createServiceClient> | null = null;
  try {
    admin = createServiceClient();
  } catch {
    admin = null;
  }

  let prefetchedHeroBuffer: Buffer | null = null;
  if (admin) {
    const heroPath = `${user.id}/${gen.project_id}/hero.jpg`;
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

  const rendered = await renderCompositePng({
    imageCandidates,
    prefetchedHeroBuffer,
    productPageUrl: projRow?.source_url ?? null,
    listingFontSources,
    brief: merged,
    templateId: studio?.templateId ?? "clean",
  });

  let fileUrl = "";
  const assetId = assetRow?.id ?? null;

  const path = `${user.id}/${gen.project_id}/${gen.id}.png`;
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

  if (assetId) {
    const prevMeta =
      (assetRow?.metadata_json as Record<string, unknown> | null | undefined) ??
      {};
    await supabase
      .from("assets")
      .update({
        file_url: fileUrl,
        metadata_json: { ...prevMeta, render: rendered.debug },
      })
      .eq("id", assetId);
  }

  return NextResponse.json({ ok: true, fileUrl, render: rendered.debug });
}
