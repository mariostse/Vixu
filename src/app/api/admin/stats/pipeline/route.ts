import { NextResponse } from "next/server";
import {
  chunkArray,
  isAdminContext,
  parseAdminPeriod,
  requireAdmin,
} from "@/lib/admin/verify-admin";
import { computePeriodSuccessRates } from "@/lib/admin/period-success-rates";

export const dynamic = "force-dynamic";

const PROJECT_STATUSES = [
  "draft",
  "scraping",
  "extracting",
  "ready",
  "generating",
  "completed",
  "failed",
] as const;

type FailureStep = "scrape" | "extract" | "generate";

function inferFailureStep(
  snap:
    | { scrape_status: string | null; extraction_status: string | null }
    | undefined,
): FailureStep {
  if (!snap) return "scrape";
  if (snap.scrape_status !== "ok") return "scrape";
  if (snap.extraction_status !== "ok") return "extract";
  return "generate";
}

function sourceDomain(
  domain: string | null | undefined,
  url: string | null | undefined,
): string {
  if (domain && domain.length > 0) return domain;
  if (!url) return "—";
  try {
    return new URL(url).hostname;
  } catch {
    return "—";
  }
}

export async function GET(request: Request) {
  const ctx = await requireAdmin();
  if (!isAdminContext(ctx)) return ctx;
  const { admin } = ctx;

  const url = new URL(request.url);
  const { startISO, endISO } = parseAdminPeriod(url.searchParams);

  const by_status: { status: string; count: number }[] = [];
  const by_status_period: { status: string; count: number }[] = [];

  for (const st of PROJECT_STATUSES) {
    const { count } = await admin
      .from("projects")
      .select("*", { count: "exact", head: true })
      .eq("status", st);
    by_status.push({ status: st, count: count ?? 0 });

    const { count: cPeriod } = await admin
      .from("projects")
      .select("*", { count: "exact", head: true })
      .eq("status", st)
      .gte("created_at", startISO)
      .lte("created_at", endISO);
    by_status_period.push({ status: st, count: cPeriod ?? 0 });
  }

  const { data: failedProjects } = await admin
    .from("projects")
    .select("id")
    .eq("status", "failed")
    .gte("updated_at", startISO)
    .lte("updated_at", endISO)
    .limit(2000);

  const failedIds = (failedProjects ?? []).map((p) => p.id as string);
  const failureCounts: Record<FailureStep, number> = {
    scrape: 0,
    extract: 0,
    generate: 0,
  };

  const latestSnap = new Map<
    string,
    { scrape_status: string | null; extraction_status: string | null }
  >();

  for (const chunk of chunkArray(failedIds, 80)) {
    if (chunk.length === 0) continue;
    const { data: snaps } = await admin
      .from("product_snapshots")
      .select("project_id, scrape_status, extraction_status, created_at")
      .in("project_id", chunk)
      .order("created_at", { ascending: false });

    for (const s of snaps ?? []) {
      const pid = s.project_id as string;
      if (!latestSnap.has(pid)) {
        latestSnap.set(pid, {
          scrape_status: (s.scrape_status as string | null) ?? null,
          extraction_status: (s.extraction_status as string | null) ?? null,
        });
      }
    }
  }

  for (const pid of failedIds) {
    const step = inferFailureStep(latestSnap.get(pid));
    failureCounts[step] += 1;
  }

  const failure_breakdown: { step: string; count: number }[] = [
    { step: "scrape", count: failureCounts.scrape },
    { step: "extract", count: failureCounts.extract },
    { step: "generate", count: failureCounts.generate },
  ];

  const { data: projectsForScrape } = await admin
    .from("projects")
    .select("id, created_at")
    .gte("created_at", startISO)
    .lte("created_at", endISO)
    .limit(3000);

  const pids = (projectsForScrape ?? []).map((p) => p.id as string);
  const createdAt = new Map<string, string>();
  for (const p of projectsForScrape ?? []) {
    createdAt.set(p.id as string, p.created_at as string);
  }

  const scrapeMs: number[] = [];
  const extractMs: number[] = [];

  for (const chunk of chunkArray(pids, 80)) {
    if (chunk.length === 0) continue;
    const { data: snaps } = await admin
      .from("product_snapshots")
      .select(
        "project_id, scraped_at, extracted_at, created_at, scrape_status, extraction_status",
      )
      .in("project_id", chunk)
      .order("created_at", { ascending: true });

    const earliest = new Map<
      string,
      {
        scraped_at: string | null;
        extracted_at: string | null;
        scrape_status: string | null;
        extraction_status: string | null;
      }
    >();

    for (const s of snaps ?? []) {
      const pid = s.project_id as string;
      if (!earliest.has(pid)) {
        earliest.set(pid, {
          scraped_at: (s.scraped_at as string | null) ?? null,
          extracted_at: (s.extracted_at as string | null) ?? null,
          scrape_status: (s.scrape_status as string | null) ?? null,
          extraction_status: (s.extraction_status as string | null) ?? null,
        });
      }
    }

    for (const pid of chunk) {
      const snap = earliest.get(pid);
      const pc = createdAt.get(pid);
      if (snap?.scraped_at && pc) {
        const d =
          new Date(snap.scraped_at).getTime() - new Date(pc).getTime();
        if (d >= 0 && d < 86_400_000) scrapeMs.push(d);
      }
      if (snap?.scraped_at && snap.extracted_at) {
        const d =
          new Date(snap.extracted_at).getTime() -
          new Date(snap.scraped_at).getTime();
        if (d >= 0 && d < 86_400_000) extractMs.push(d);
      }
    }
  }

  const { data: gens } = await admin
    .from("generations")
    .select("started_at, completed_at")
    .eq("status", "completed")
    .not("started_at", "is", null)
    .not("completed_at", "is", null)
    .gte("completed_at", startISO)
    .lte("completed_at", endISO)
    .limit(5000);

  const genMs: number[] = [];
  for (const g of gens ?? []) {
    const st = g.started_at as string;
    const en = g.completed_at as string;
    const d = new Date(en).getTime() - new Date(st).getTime();
    if (d >= 0 && d < 3_600_000) genMs.push(d);
  }

  const avg = (arr: number[]) =>
    arr.length === 0
      ? 0
      : Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);

  const successRates = await computePeriodSuccessRates(
    admin,
    startISO,
    endISO,
  );

  const { data: recentFailed } = await admin
    .from("projects")
    .select(
      "id, source_domain, source_url, created_at, updated_at, error_message, workspace_id, workspaces(owner_id)",
    )
    .eq("status", "failed")
    .gte("updated_at", startISO)
    .lte("updated_at", endISO)
    .order("updated_at", { ascending: false })
    .limit(20);

  const recentIds = (recentFailed ?? []).map((p) => p.id as string);
  const recentSnap = new Map<
    string,
    { scrape_status: string | null; extraction_status: string | null }
  >();

  for (const chunk of chunkArray(recentIds, 80)) {
    if (chunk.length === 0) continue;
    const { data: snaps } = await admin
      .from("product_snapshots")
      .select("project_id, scrape_status, extraction_status, created_at")
      .in("project_id", chunk)
      .order("created_at", { ascending: false });
    for (const s of snaps ?? []) {
      const pid = s.project_id as string;
      if (!recentSnap.has(pid)) {
        recentSnap.set(pid, {
          scrape_status: (s.scrape_status as string | null) ?? null,
          extraction_status: (s.extraction_status as string | null) ?? null,
        });
      }
    }
  }

  const ownerIds = [
    ...new Set(
      (recentFailed ?? [])
        .map((p) => {
          const w = p as { workspaces?: { owner_id?: string } | null };
          return w.workspaces?.owner_id;
        })
        .filter(Boolean) as string[],
    ),
  ];

  const emailByOwner = new Map<string, string>();
  if (ownerIds.length > 0) {
    const { data: profs } = await admin
      .from("profiles")
      .select("id, email")
      .in("id", ownerIds);
    for (const pr of profs ?? []) {
      emailByOwner.set(
        pr.id as string,
        (pr.email as string | null) ?? "—",
      );
    }
  }

  const recent_failures = (recentFailed ?? []).map((p) => {
    const row = p as {
      id: string;
      source_domain?: string | null;
      source_url?: string | null;
      created_at: string;
      updated_at: string;
      error_message?: string | null;
      workspaces?: { owner_id?: string } | null;
    };
    const owner = row.workspaces?.owner_id;
    const step = inferFailureStep(recentSnap.get(row.id));
    return {
      project_id: row.id,
      user_email: owner ? (emailByOwner.get(owner) ?? "—") : "—",
      source_domain: sourceDomain(row.source_domain, row.source_url),
      failed_step: step,
      created_at: row.created_at,
      failed_at: row.updated_at,
      error_message: (row.error_message ?? "").trim(),
    };
  });

  const capRate = (n: number) => Math.min(100, Math.max(0, n));

  return NextResponse.json({
    by_status,
    by_status_period,
    failure_breakdown,
    avg_scrape_ms: avg(scrapeMs),
    avg_extract_ms: avg(extractMs),
    avg_generate_ms: avg(genMs),
    success_rates: {
      scrape: capRate(successRates.scrape_success_rate),
      extract: capRate(successRates.extract_success_rate),
      generate: capRate(successRates.generate_success_rate),
    },
    recent_failures,
  });
}
