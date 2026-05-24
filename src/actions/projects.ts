"use server";

import { createClient } from "@/lib/supabase/server";
import { newProjectSchema, type NewProjectInput } from "@/lib/validators/project";
import { revalidatePath } from "next/cache";
import { ensureWorkspaceIdForUser } from "@/actions/workspace";
import { logEvent } from "@/lib/analytics";
import { assertUrlSafeForServerSideFetch } from "@/lib/security/safe-server-fetch-url";

function domainFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Stored on new projects; UI no longer collects these. */
const DEFAULT_OUTPUT_TYPES = ["ads", "social_posts", "listings"] as const;
const DEFAULT_PLATFORMS = [
  "instagram",
  "facebook",
  "tiktok",
  "amazon",
  "shopify",
  "pinterest",
  "google_display",
] as const;

export async function createProject(input: NewProjectInput) {
  const parsed = newProjectSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  try {
    await assertUrlSafeForServerSideFetch(parsed.data.sourceUrl);
  } catch {
    return {
      error: {
        sourceUrl: [
          "That URL cannot be used (private networks and some hosts are blocked).",
        ],
      },
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: { _form: ["Not signed in"] } };

  const { data: ws } = await supabase
    .from("workspaces")
    .select("id")
    .eq("owner_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!ws) return { error: { _form: ["No workspace"] } };

  const { count } = await supabase
    .from("projects")
    .select("*", { count: "exact", head: true })
    .eq("workspace_id", ws.id);

  const limit = Number(process.env.PROJECT_LIMIT_PER_WORKSPACE ?? "100");
  if (count !== null && count >= limit) {
    return {
      error: {
        _form: [`Project limit reached (${limit}). Delete old projects or contact support.`],
      },
    };
  }

  const { data: project, error } = await supabase
    .from("projects")
    .insert({
      workspace_id: ws.id,
      source_url: parsed.data.sourceUrl,
      source_domain: domainFromUrl(parsed.data.sourceUrl),
      status: "draft",
      output_types: [...DEFAULT_OUTPUT_TYPES],
      platforms: [...DEFAULT_PLATFORMS],
      brand_tone: "clean",
    })
    .select("id")
    .single();

  if (error) {
    return { error: { _form: [error.message] } };
  }

  void logEvent(
    "url_pasted",
    {
      url_host: domainFromUrl(parsed.data.sourceUrl),
    },
    {
      userId: user.id,
      workspaceId: ws.id,
      projectId: project.id,
    },
  );

  revalidatePath("/dashboard");
  return { success: true, projectId: project.id };
}

export async function listProjects() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const wsId = await ensureWorkspaceIdForUser();
  if (!wsId) return [];

  const ws = { id: wsId };

  const { data } = await supabase
    .from("projects")
    .select("id, source_url, product_title, status, created_at")
    .eq("workspace_id", ws.id)
    .order("created_at", { ascending: false });

  return data ?? [];
}

export async function getProject(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: project } = await supabase
    .from("projects")
    .select(
      "id, workspace_id, source_url, source_domain, product_title, status, output_types, platforms, brand_tone, angles_json, selected_angle_ids, created_at",
    )
    .eq("id", id)
    .maybeSingle();

  if (!project) return null;

  const { data: ws } = await supabase
    .from("workspaces")
    .select("owner_id")
    .eq("id", project.workspace_id)
    .maybeSingle();

  if (!ws || ws.owner_id !== user.id) return null;

  return project;
}

export async function duplicateProject(projectId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { data: orig } = await supabase
    .from("projects")
    .select(
      "workspace_id, source_url, source_domain, product_title, output_types, platforms, brand_tone, angles_json, selected_angle_ids",
    )
    .eq("id", projectId)
    .maybeSingle();

  if (!orig) return { error: "Project not found" };

  const { data: ws } = await supabase
    .from("workspaces")
    .select("id")
    .eq("owner_id", user.id)
    .eq("id", orig.workspace_id)
    .maybeSingle();

  if (!ws) return { error: "Forbidden" };

  const { data: created, error } = await supabase
    .from("projects")
    .insert({
      workspace_id: orig.workspace_id,
      source_url: orig.source_url,
      source_domain: orig.source_domain,
      product_title: orig.product_title
        ? `${orig.product_title} (copy)`
        : null,
      status: "draft",
      output_types: orig.output_types,
      platforms: orig.platforms,
      brand_tone: orig.brand_tone,
      angles_json: orig.angles_json,
      selected_angle_ids: orig.selected_angle_ids,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/dashboard");
  return { success: true, projectId: created.id };
}

export async function deleteProject(projectId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" as const };

  const project = await getProject(projectId);
  if (!project) return { error: "Project not found" as const };

  const { error } = await supabase.from("projects").delete().eq("id", projectId);
  if (error) return { error: error.message };

  revalidatePath("/projects");
  revalidatePath("/dashboard");
  revalidatePath(`/projects/${projectId}`);
  return { success: true as const };
}
