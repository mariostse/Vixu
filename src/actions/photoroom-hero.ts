"use server";

import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { firstFetchableImageBuffer } from "@/lib/images/product-image-fetch";

export async function persistHeroFromRemoteUrl(
  projectId: string,
  imageUrl: string,
): Promise<{ ok: true; heroUrl: string } | { error: string }> {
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
    .select("id, metadata_json")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!snap?.id) return { error: "No product snapshot" };

  const trimmed = imageUrl.trim();
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
    return { error: "Invalid image URL" };
  }

  let admin: ReturnType<typeof createServiceClient> | null = null;
  try {
    admin = createServiceClient();
  } catch {
    admin = null;
  }
  if (!admin) {
    return { error: "Storage is not configured" };
  }

  const hit = await firstFetchableImageBuffer({
    imageCandidates: [trimmed],
    productPageUrl: project.source_url ?? null,
  });
  if (!hit) {
    return { error: "Could not download image from that URL" };
  }

  let heroPublicUrl: string;
  try {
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
    if (upErr) {
      return { error: upErr.message };
    }
    const { data: pub } = admin.storage.from("assets").getPublicUrl(path);
    heroPublicUrl = pub.publicUrl;
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Could not process image",
    };
  }

  const prevMeta =
    (snap.metadata_json as Record<string, unknown> | null) ?? {};
  const nextMeta: Record<string, unknown> = {
    ...prevMeta,
    photoroom_hero_paste_at: new Date().toISOString(),
  };

  const { error: upSnap } = await supabase
    .from("product_snapshots")
    .update({
      hero_image_url: heroPublicUrl,
      metadata_json: nextMeta,
    })
    .eq("id", snap.id);

  if (upSnap) return { error: upSnap.message };

  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/extract`);
  return { ok: true, heroUrl: heroPublicUrl };
}
