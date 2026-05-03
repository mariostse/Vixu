import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";
import {
  chunkArray,
  isAdminContext,
  parseAdminPeriod,
  requireAdmin,
} from "@/lib/admin/verify-admin";

export const dynamic = "force-dynamic";

const MAX_USERS = 500;

async function listUsersCapped(
  admin: SupabaseClient,
  max: number,
): Promise<User[]> {
  const out: User[] = [];
  let page = 1;
  const perPage = Math.min(1000, max);

  while (out.length < max) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) throw new Error(error.message);
    const batch = data.users;
    if (!batch.length) break;
    for (const u of batch) {
      out.push(u);
      if (out.length >= max) break;
    }
    if (batch.length < perPage) break;
    page += 1;
    if (page > 20) break;
  }

  return out.slice(0, max);
}

export async function GET(request: Request) {
  const ctx = await requireAdmin();
  if (!isAdminContext(ctx)) return ctx;
  const { admin } = ctx;

  const { startISO, endISO } = parseAdminPeriod(new URL(request.url).searchParams);

  let users: User[];
  try {
    users = await listUsersCapped(admin, MAX_USERS);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to list users";
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  const userIds = users.map((u) => u.id);
  if (userIds.length === 0) {
    return NextResponse.json({ users: [] });
  }

  const { data: workspaces } = await admin
    .from("workspaces")
    .select("id, owner_id")
    .in("owner_id", userIds);

  const wsIdToOwner = new Map<string, string>();
  const ownerToWsIds = new Map<string, string[]>();
  for (const w of workspaces ?? []) {
    const wid = w.id as string;
    const oid = w.owner_id as string;
    wsIdToOwner.set(wid, oid);
    const arr = ownerToWsIds.get(oid) ?? [];
    arr.push(wid);
    ownerToWsIds.set(oid, arr);
  }

  const allWsIds = [...wsIdToOwner.keys()];
  const projects: { id: string; workspace_id: string; updated_at: string }[] =
    [];

  const MAX_PROJECT_ROWS = 10_000;
  for (const chunk of chunkArray(allWsIds, 80)) {
    if (chunk.length === 0 || projects.length >= MAX_PROJECT_ROWS) continue;
    const remaining = MAX_PROJECT_ROWS - projects.length;
    const { data: chunkProjects } = await admin
      .from("projects")
      .select("id, workspace_id, updated_at")
      .in("workspace_id", chunk)
      .order("updated_at", { ascending: false })
      .limit(Math.min(5000, remaining));
    for (const p of chunkProjects ?? []) {
      projects.push({
        id: p.id as string,
        workspace_id: p.workspace_id as string,
        updated_at: p.updated_at as string,
      });
      if (projects.length >= MAX_PROJECT_ROWS) break;
    }
  }

  const ownerToProjectIds = new Map<string, string[]>();
  const ownerLastProjMs = new Map<string, number>();
  const projectIds: string[] = [];

  for (const p of projects) {
    const owner = wsIdToOwner.get(p.workspace_id);
    if (!owner) continue;
    projectIds.push(p.id);
    const arr = ownerToProjectIds.get(owner) ?? [];
    arr.push(p.id);
    ownerToProjectIds.set(owner, arr);
    const t = new Date(p.updated_at).getTime();
    ownerLastProjMs.set(owner, Math.max(ownerLastProjMs.get(owner) ?? 0, t));
  }

  const projectCountByOwner = new Map<string, number>();
  for (const [oid, ids] of ownerToProjectIds) {
    projectCountByOwner.set(oid, ids.length);
  }

  const assetCountByProject = new Map<string, number>();
  const exportCountByProject = new Map<string, number>();

  for (const chunk of chunkArray(projectIds, 100)) {
    if (chunk.length === 0) continue;
    const { data: assets } = await admin
      .from("assets")
      .select("id, project_id")
      .in("project_id", chunk);
    for (const a of assets ?? []) {
      const pid = a.project_id as string | null;
      if (!pid) continue;
      assetCountByProject.set(pid, (assetCountByProject.get(pid) ?? 0) + 1);
    }

    const { data: exports } = await admin
      .from("export_sets")
      .select("id, project_id")
      .in("project_id", chunk);
    for (const ex of exports ?? []) {
      const pid = ex.project_id as string;
      exportCountByProject.set(pid, (exportCountByProject.get(pid) ?? 0) + 1);
    }
  }

  const rollup = (byProject: Map<string, number>, owner: string) => {
    const pids = ownerToProjectIds.get(owner) ?? [];
    let n = 0;
    for (const pid of pids) {
      n += byProject.get(pid) ?? 0;
    }
    return n;
  };

  const photoroomClicksByUser = new Map<string, number>();

  for (const chunk of chunkArray(userIds, 80)) {
    const { data: clicks } = await admin
      .from("analytics_events")
      .select("user_id")
      .eq("event_name", "photoroom_referral_clicked")
      .gte("created_at", startISO)
      .lte("created_at", endISO)
      .in("user_id", chunk)
      .limit(10_000);
    for (const row of clicks ?? []) {
      const uid = row.user_id as string;
      photoroomClicksByUser.set(
        uid,
        (photoroomClicksByUser.get(uid) ?? 0) + 1,
      );
    }
  }

  const { data: profiles } = await admin
    .from("profiles")
    .select("id, email")
    .in("id", userIds);

  const emailById = new Map<string, string>();
  for (const pr of profiles ?? []) {
    emailById.set(pr.id as string, (pr.email as string | null) ?? "");
  }

  const usersOut = users.map((u) => {
    const uid = u.id;
    const project_count = projectCountByOwner.get(uid) ?? 0;
    const asset_count = rollup(assetCountByProject, uid);
    const export_count = rollup(exportCountByProject, uid);
    const lastProj = ownerLastProjMs.get(uid) ?? 0;
    const signInMs = u.last_sign_in_at
      ? new Date(u.last_sign_in_at).getTime()
      : 0;
    const lastMs = Math.max(lastProj, signInMs);
    const last_active =
      lastMs > 0
        ? new Date(lastMs).toISOString()
        : (u.last_sign_in_at ?? u.created_at ?? null);

    return {
      user_id: uid,
      email: emailById.get(uid) || u.email || "",
      created_at: u.created_at ?? "",
      project_count,
      asset_count,
      export_count,
      last_active,
      photoroom_clicks: photoroomClicksByUser.get(uid) ?? 0,
    };
  });

  return NextResponse.json({ users: usersOut });
}
