import type { SupabaseClient } from "@supabase/supabase-js";
import { chunkArray } from "@/lib/admin/verify-admin";

export type PeriodSuccessRates = {
  scrape_success_rate: number;
  extract_success_rate: number;
  generate_success_rate: number;
};

/**
 * Success rates for projects **created** in [startISO, endISO]:
 * scrape = latest snapshot scrape_status ok, extract = extraction ok, generate = status completed.
 */
export async function computePeriodSuccessRates(
  admin: SupabaseClient,
  startISO: string,
  endISO: string,
): Promise<PeriodSuccessRates> {
  const { data: periodProjects } = await admin
    .from("projects")
    .select("id, status, created_at")
    .gte("created_at", startISO)
    .lte("created_at", endISO);

  const projectIds = (periodProjects ?? []).map((p) => p.id as string);
  const periodCount = projectIds.length;

  let scrapeOk = 0;
  let extractOk = 0;
  let generateOk = 0;

  if (periodCount > 0) {
    const completedIds = new Set(
      (periodProjects ?? [])
        .filter((p) => p.status === "completed")
        .map((p) => p.id as string),
    );
    generateOk = completedIds.size;

    const latestByProject = new Map<
      string,
      { scrape_status: string | null; extraction_status: string | null }
    >();

    for (const chunk of chunkArray(projectIds, 80)) {
      const { data: snaps } = await admin
        .from("product_snapshots")
        .select("project_id, scrape_status, extraction_status, created_at")
        .in("project_id", chunk)
        .order("created_at", { ascending: false });

      for (const s of snaps ?? []) {
        const pid = s.project_id as string;
        if (!latestByProject.has(pid)) {
          latestByProject.set(pid, {
            scrape_status: (s.scrape_status as string | null) ?? null,
            extraction_status: (s.extraction_status as string | null) ?? null,
          });
        }
      }
    }

    for (const pid of projectIds) {
      const snap = latestByProject.get(pid);
      if (snap?.scrape_status === "ok") scrapeOk += 1;
      if (snap?.extraction_status === "ok") extractOk += 1;
    }
  }

  const denom = Math.max(1, periodCount);
  const pct = (ok: number) =>
    Math.min(100, Math.max(0, Math.round((ok / denom) * 1000) / 10));
  return {
    scrape_success_rate: pct(scrapeOk),
    extract_success_rate: pct(extractOk),
    generate_success_rate: pct(generateOk),
  };
}
