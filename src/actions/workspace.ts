"use server";

import { createClient } from "@/lib/supabase/server";

export async function getWorkspaceForUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: ws, error } = await supabase
    .from("workspaces")
    .select("id, name")
    .eq("owner_id", user.id)
    .limit(1)
    .maybeSingle();

  if (error || !ws) return null;
  return ws;
}
