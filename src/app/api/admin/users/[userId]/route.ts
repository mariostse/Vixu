import { NextResponse } from "next/server";
import { chunkArray, isAdminContext, parseAdminPeriod, requireAdmin } from "@/lib/admin/verify-admin";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  const ctx = await requireAdmin();
  if (!isAdminContext(ctx)) return ctx;
  const { admin } = ctx;

  const { startISO, endISO } = parseAdminPeriod(new URL(request.url).searchParams);

  const { userId } = await context.params;
  if (!userId) {
    return NextResponse.json({ error: "Missing user id" }, { status: 400 });
  }

  const { data: authUser, error: authErr } =
    await admin.auth.admin.getUserById(userId);
  if (authErr || !authUser.user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const u = authUser.user;

  const { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  const { data: workspaces } = await admin
    .from("workspaces")
    .select("id")
    .eq("owner_id", userId);

  const wsIds = (workspaces ?? []).map((w) => w.id as string);
  let projects: {
    id: string;
    status: string;
    source_url: string;
    source_domain: string | null;
    product_title: string | null;
    created_at: string;
    updated_at: string;
  }[] = [];

  if (wsIds.length > 0) {
    const { data: prows } = await admin
      .from("projects")
      .select(
        "id, status, source_url, source_domain, product_title, created_at, updated_at",
      )
      .in("workspace_id", wsIds)
      .order("created_at", { ascending: false })
      .limit(500);
    projects = (prows ?? []) as typeof projects;
  }

  const projectIds = projects.map((p) => p.id);
  const assetCounts = new Map<string, number>();

  if (projectIds.length > 0) {
    const chunkSize = 80;
    for (let i = 0; i < projectIds.length; i += chunkSize) {
      const chunk = projectIds.slice(i, i + chunkSize);
      const { data: assets } = await admin
        .from("assets")
        .select("id, project_id")
        .in("project_id", chunk);
      for (const a of assets ?? []) {
        const pid = a.project_id as string | null;
        if (!pid) continue;
        assetCounts.set(pid, (assetCounts.get(pid) ?? 0) + 1);
      }
    }
  }

  const projectsWithAssets = projects.map((p) => ({
    ...p,
    asset_count: assetCounts.get(p.id) ?? 0,
  }));

  let export_count_total = 0;
  for (const chunk of chunkArray(projectIds, 100)) {
    if (chunk.length === 0) continue;
    const { data: exports } = await admin
      .from("export_sets")
      .select("id")
      .in("project_id", chunk);
    export_count_total += exports?.length ?? 0;
  }

  const asset_count_total = projectsWithAssets.reduce(
    (acc, p) => acc + p.asset_count,
    0,
  );

  const { count: photoroom_clicks, error: prErr } = await admin
    .from("analytics_events")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("event_name", "photoroom_referral_clicked")
    .gte("created_at", startISO)
    .lte("created_at", endISO);

  if (prErr) {
    return NextResponse.json({ error: prErr.message }, { status: 500 });
  }

  const { data: analytics_events, error: evErr } = await admin
    .from("analytics_events")
    .select("id, event_name, properties, created_at")
    .eq("user_id", userId)
    .gte("created_at", startISO)
    .lte("created_at", endISO)
    .order("created_at", { ascending: false })
    .limit(50);

  if (evErr) {
    return NextResponse.json({ error: evErr.message }, { status: 500 });
  }

  return NextResponse.json({
    profile: profile ?? null,
    auth: {
      id: u.id,
      email: u.email,
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at ?? null,
    },
    summary: {
      project_count: projectsWithAssets.length,
      asset_count: asset_count_total,
      export_count: export_count_total,
      photoroom_clicks: photoroom_clicks ?? 0,
    },
    projects: projectsWithAssets,
    analytics_events: analytics_events ?? [],
  });
}
