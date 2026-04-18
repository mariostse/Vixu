"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * Ensures profile, workspace, and default brand kit exist for the current user.
 * Call before any workspace-scoped insert when the DB signup trigger may have been skipped.
 */
export async function ensureWorkspaceIdForUser(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase.rpc("ensure_user_workspace");
  if (error) {
    console.error("ensure_user_workspace", error);
    return null;
  }
  return data as string;
}

export async function getWorkspaceForUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const wsId = await ensureWorkspaceIdForUser();
  if (!wsId) return null;

  const { data: ws, error } = await supabase
    .from("workspaces")
    .select("id, name")
    .eq("id", wsId)
    .maybeSingle();

  if (error || !ws) return null;
  return ws;
}
