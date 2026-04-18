"use server";

import { createClient } from "@/lib/supabase/server";

export async function getProjectDetail(projectId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: project } = await supabase
    .from("projects")
    .select(
      "id, source_url, product_title, status, output_types, platforms, brand_tone, angles_json, selected_angle_ids, created_at, workspace_id",
    )
    .eq("id", projectId)
    .maybeSingle();

  if (!project) return null;

  const { data: ws } = await supabase
    .from("workspaces")
    .select("owner_id")
    .eq("id", project.workspace_id)
    .maybeSingle();

  if (!ws || ws.owner_id !== user.id) return null;

  const { data: snapshot } = await supabase
    .from("product_snapshots")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: generations } = await supabase
    .from("generations")
    .select("id, type, platform, aspect_ratio, concept_name, status, angle_name, studio_json, prompt_json, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  const genIds = (generations ?? []).map((g) => g.id);
  let assets: {
    id: string;
    generation_id: string;
    file_url: string;
    width: number | null;
    height: number | null;
    metadata_json: unknown | null;
  }[] = [];

  if (genIds.length) {
    const { data: assetRows } = await supabase
      .from("assets")
      .select("id, generation_id, file_url, width, height, metadata_json")
      .in("generation_id", genIds);
    assets = assetRows ?? [];
  }

  return { project, snapshot, generations: generations ?? [], assets };
}
