"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { ProductJson } from "@/types/database";
import {
  SELECTED_LISTING_IMAGE_URLS_META_KEY,
  applyListingImageAllowlist,
  fullRankedListingImageUrls,
  listingUrlsLooselyMatch,
  parseSelectedListingImageUrls,
  selectionCoversAllRanked,
} from "@/lib/images/listing-image-selection";

export async function saveListingImageSelection(
  projectId: string,
  orderedUrls: string[],
): Promise<{ ok: true } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { data: project } = await supabase
    .from("projects")
    .select("workspace_id, source_url")
    .eq("id", projectId)
    .maybeSingle();

  if (!project) return { error: "Project not found" };

  const { data: ws } = await supabase
    .from("workspaces")
    .select("owner_id")
    .eq("id", project.workspace_id)
    .maybeSingle();

  if (!ws || ws.owner_id !== user.id) return { error: "Forbidden" };

  const { data: snap } = await supabase
    .from("product_snapshots")
    .select(
      "id, metadata_json, hero_image_url, gallery_urls, gallery_json, product_json",
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!snap?.id) return { error: "No product snapshot" };

  const productJson = snap.product_json as ProductJson | null;
  if (!productJson) return { error: "Missing product data" };

  const rankedFull = fullRankedListingImageUrls({
    hero_image_url: snap.hero_image_url,
    productJson,
    gallery_urls: snap.gallery_urls,
    gallery_json: snap.gallery_json,
    productPageUrl: project.source_url ?? null,
  });

  const trimmed = orderedUrls
    .map((s) => (typeof s === "string" ? s.trim() : ""))
    .filter(Boolean);

  const validated = applyListingImageAllowlist(rankedFull, orderedUrls);
  const prevMeta =
    (snap.metadata_json as Record<string, unknown> | null) ?? {};

  let nextMeta: Record<string, unknown> = { ...prevMeta };

  if (trimmed.length > 0) {
    const anyMatch = trimmed.some((t) =>
      rankedFull.some((r) => r === t || listingUrlsLooselyMatch(r, t)),
    );
    if (!anyMatch) {
      return {
        error:
          "Could not match your selected listing images to this product snapshot. Refresh the page and try again.",
      };
    }
  }

  if (
    trimmed.length === 0 ||
    selectionCoversAllRanked(validated, rankedFull)
  ) {
    delete nextMeta[SELECTED_LISTING_IMAGE_URLS_META_KEY];
  } else {
    nextMeta[SELECTED_LISTING_IMAGE_URLS_META_KEY] = validated;
  }

  const { error } = await supabase
    .from("product_snapshots")
    .update({ metadata_json: nextMeta })
    .eq("id", snap.id);

  if (error) return { error: error.message };

  revalidatePath(`/projects/${projectId}`);
  return { ok: true };
}
