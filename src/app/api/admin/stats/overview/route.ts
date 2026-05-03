import { NextResponse } from "next/server";
import {
  isAdminContext,
  parseAdminPeriod,
  requireAdmin,
} from "@/lib/admin/verify-admin";
import { computePeriodSuccessRates } from "@/lib/admin/period-success-rates";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await requireAdmin();
  if (!isAdminContext(ctx)) return ctx;
  const { admin } = ctx;

  const url = new URL(request.url);
  const { startISO, endISO, prevStartISO, prevEndISO } = parseAdminPeriod(
    url.searchParams,
  );

  const [
    { count: total_users },
    { count: new_users_period },
    { count: new_users_previous_period },
    { count: total_projects },
    { count: projects_period },
    { count: projects_previous_period },
    { count: total_assets },
    { count: total_exports },
  ] = await Promise.all([
    admin.from("profiles").select("*", { count: "exact", head: true }),
    admin
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .gte("created_at", startISO)
      .lte("created_at", endISO),
    admin
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .gte("created_at", prevStartISO)
      .lt("created_at", prevEndISO),
    admin.from("projects").select("*", { count: "exact", head: true }),
    admin
      .from("projects")
      .select("*", { count: "exact", head: true })
      .gte("created_at", startISO)
      .lte("created_at", endISO),
    admin
      .from("projects")
      .select("*", { count: "exact", head: true })
      .gte("created_at", prevStartISO)
      .lt("created_at", prevEndISO),
    admin.from("assets").select("*", { count: "exact", head: true }),
    admin.from("export_sets").select("*", { count: "exact", head: true }),
  ]);

  const { data: activeRows } = await admin
    .from("projects")
    .select("workspaces!inner(owner_id)")
    .gte("created_at", startISO)
    .lte("created_at", endISO);

  const activeOwners = new Set<string>();
  for (const row of activeRows ?? []) {
    const w = row as { workspaces?: { owner_id?: string } };
    const id = w.workspaces?.owner_id;
    if (id) activeOwners.add(id);
  }
  const active_users_period = activeOwners.size;

  const { data: activePrevRows } = await admin
    .from("projects")
    .select("workspaces!inner(owner_id)")
    .gte("created_at", prevStartISO)
    .lt("created_at", prevEndISO);

  const activePrevOwners = new Set<string>();
  for (const row of activePrevRows ?? []) {
    const w = row as { workspaces?: { owner_id?: string } };
    const id = w.workspaces?.owner_id;
    if (id) activePrevOwners.add(id);
  }
  const active_users_previous_period = activePrevOwners.size;

  const rates = await computePeriodSuccessRates(admin, startISO, endISO);
  const capRate = (n: number) => Math.min(100, Math.max(0, n));

  return NextResponse.json({
    total_users: total_users ?? 0,
    new_users_period: new_users_period ?? 0,
    new_users_previous_period: new_users_previous_period ?? 0,
    active_users_period,
    active_users_previous_period,
    total_projects: total_projects ?? 0,
    projects_period: projects_period ?? 0,
    projects_previous_period: projects_previous_period ?? 0,
    scrape_success_rate: capRate(rates.scrape_success_rate),
    extract_success_rate: capRate(rates.extract_success_rate),
    generate_success_rate: capRate(rates.generate_success_rate),
    total_assets: total_assets ?? 0,
    total_exports: total_exports ?? 0,
  });
}
