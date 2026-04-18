"use server";

import { createClient } from "@/lib/supabase/server";
import type { StudioState } from "@/types/database";
import { revalidatePath } from "next/cache";

export async function updateGenerationStudio(
  generationId: string,
  studio: StudioState,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { data: gen } = await supabase
    .from("generations")
    .select("project_id")
    .eq("id", generationId)
    .maybeSingle();

  if (!gen) return { error: "Not found" };

  const { data: p } = await supabase
    .from("projects")
    .select("workspace_id")
    .eq("id", gen.project_id)
    .maybeSingle();

  if (!p) return { error: "Not found" };

  const { data: ws } = await supabase
    .from("workspaces")
    .select("owner_id")
    .eq("id", p.workspace_id)
    .maybeSingle();

  if (!ws || ws.owner_id !== user.id) return { error: "Forbidden" };

  const { error } = await supabase
    .from("generations")
    .update({ studio_json: studio })
    .eq("id", generationId);

  if (error) return { error: error.message };
  revalidatePath(`/projects/${gen.project_id}`);
  return { success: true };
}
