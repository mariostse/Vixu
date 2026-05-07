"use server";

import { createClient } from "@/lib/supabase/server";
import { productJsonSchema } from "@/lib/ai/product-schema";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/admin";
import { firstFetchableImageBuffer } from "@/lib/images/product-image-fetch";
import sharp from "sharp";

export async function saveManualProductJson(projectId: string, rawJson: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  let parsed: unknown;
  try {
    // Strip out single-line comments (// ...) to support user-friendly templates
    const cleanedJson = rawJson
      .split("\n")
      .map((line) => {
        const commentIndex = line.indexOf("//");
        return commentIndex >= 0 ? line.slice(0, commentIndex) : line;
      })
      .join("\n");
    parsed = JSON.parse(cleanedJson);
  } catch {
    return { error: "Invalid JSON" };
  }

  const result = productJsonSchema.safeParse(parsed);
  if (!result.success) {
    return { error: "JSON does not match product schema" };
  }

  const { data: project } = await supabase
    .from("projects")
    .select("workspace_id")
    .eq("id", projectId)
    .maybeSingle();

  if (!project) return { error: "Project not found" };

  const { data: ws } = await supabase
    .from("workspaces")
    .select("owner_id")
    .eq("id", project.workspace_id)
    .maybeSingle();

  if (!ws || ws.owner_id !== user.id) return { error: "Forbidden" };

  // Best-effort: persist hero image so downstream generation doesn't rely on remote hotlinks.
  let persistedHeroUrl: string | null = null;
  try {
    const admin = createServiceClient();
    const hit = await firstFetchableImageBuffer({
      imageCandidates: [result.data.image_urls[0]],
      productPageUrl: null,
    });
    if (hit) {
      const jpg = await sharp(hit.bytes)
        .rotate()
        .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 86, mozjpeg: true })
        .toBuffer();
      const path = `${user.id}/${projectId}/hero.jpg`;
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

  await supabase.from("product_snapshots").insert({
    project_id: projectId,
    extracted_text: "Manual paste",
    raw_markdown: "Manual paste",
    product_json: result.data,
    hero_image_url: persistedHeroUrl ?? result.data.image_urls[0] ?? null,
    gallery_json: result.data.image_urls,
    gallery_urls: result.data.image_urls,
    price_text: result.data.price || null,
    scrape_provider: "manual",
    scrape_status: "ok",
    extraction_status: "ok",
    metadata_json: { manual: true },
  });

  await supabase
    .from("projects")
    .update({
      product_title: result.data.product_name,
      status: "ready",
    })
    .eq("id", projectId);

  revalidatePath(`/projects/${projectId}`);
  return { success: true };
}
