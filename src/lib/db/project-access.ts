import type { SupabaseClient } from "@supabase/supabase-js";

export async function assertProjectOwned(
  supabase: SupabaseClient,
  projectId: string,
  userId: string,
) {
  const { data: project, error } = await supabase
    .from("projects")
    .select(
      "id, workspace_id, status, brand_tone, output_types, platforms, source_url",
    )
    .eq("id", projectId)
    .maybeSingle();

  if (error || !project) {
    return { error: "Project not found" as const, project: null };
  }

  const { data: ws } = await supabase
    .from("workspaces")
    .select("owner_id")
    .eq("id", project.workspace_id)
    .maybeSingle();

  if (!ws || ws.owner_id !== userId) {
    return { error: "Forbidden" as const, project: null };
  }

  return { error: null, project };
}
