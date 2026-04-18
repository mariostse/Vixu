"use server";

import { createClient } from "@/lib/supabase/server";
import { productJsonSchema } from "@/lib/ai/product-schema";
import { revalidatePath } from "next/cache";

export async function saveManualProductJson(projectId: string, rawJson: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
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

  await supabase.from("product_snapshots").insert({
    project_id: projectId,
    extracted_text: "Manual paste",
    raw_markdown: "Manual paste",
    product_json: result.data,
    hero_image_url: result.data.image_urls[0] ?? null,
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
