"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DateRangePicker } from "@/components/admin/DateRangePicker";
import {
  adminDateRangeQuery,
  adminPeriodComparisonLabel,
  adminPeriodShortLabel,
  useAdminDateRange,
} from "@/lib/admin/use-admin-date-range";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { FunnelChart } from "@/components/admin/FunnelChart";

type OverviewPayload = {
  total_users: number;
  new_users_period: number;
  new_users_previous_period: number;
  active_users_period: number;
  active_users_previous_period: number;
  total_projects: number;
  projects_period: number;
  projects_previous_period: number;
  total_assets: number;
  total_exports: number;
};

type SignupsChartPayload = {
  data: { date: string; count: number }[];
};

type PipelinePayload = {
  by_status: { status: string; count: number }[];
  by_status_period?: { status: string; count: number }[];
  failure_breakdown: { step: string; count: number }[];
  avg_scrape_ms: number;
  avg_extract_ms: number;
  avg_generate_ms: number;
  success_rates: { scrape: number; extract: number; generate: number };
  recent_failures: {
    project_id: string;
    user_email: string;
    source_domain: string;
    failed_step: string;
    created_at: string;
    failed_at?: string;
    error_message?: string;
  }[];
};

type PhotoroomPayload = {
  panel_views: number;
  referral_clicks: number;
  click_through_rate: number;
  paste_backs: number;
};

function DeltaChip({ current, previous }: { current: number; previous: number }) {
  const d = current - previous;
  if (d === 0) {
    return (
      <span className="text-muted-foreground rounded-md bg-muted px-2 py-0.5 text-xs font-medium">
        Flat
      </span>
    );
  }
  const positive = d > 0;
  return (
    <span
      className={cn(
        "rounded-md px-2 py-0.5 text-xs font-medium",
        positive
          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
          : "bg-red-500/15 text-red-700 dark:text-red-400",
      )}
    >
      {positive ? "+" : ""}
      {d}
    </span>
  );
}

function barColor(pct: number) {
  if (pct >= 90) return "bg-emerald-500";
  if (pct >= 70) return "bg-amber-500";
  return "bg-red-500";
}

function SignupsSvgChart({
  series,
}: {
  series: { date: string; count: number }[];
}) {
  if (series.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">No signups in this range.</p>
    );
  }

  const w = 560;
  const h = 200;
  const pad = 28;
  const maxY = Math.max(1, ...series.map((d) => d.count));
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;

  const points = series.map((d, i) => {
    const x = pad + (innerW * (series.length <= 1 ? 0.5 : i / (series.length - 1)));
    const y = pad + innerH - (innerH * d.count) / maxY;
    return `${x},${y}`;
  });

  const pathD = `M ${points.join(" L ")}`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="text-primary h-auto w-full max-w-full"
      role="img"
      aria-label="Daily signups"
    >
      <rect
        x={0}
        y={0}
        width={w}
        height={h}
        className="fill-muted/20"
        rx={8}
      />
      <path
        d={pathD}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {series.map((d, i) => {
        const x = pad + (innerW * (series.length <= 1 ? 0.5 : i / (series.length - 1)));
        const y = pad + innerH - (innerH * d.count) / maxY;
        return (
          <circle key={d.date} cx={x} cy={y} r={3} className="fill-primary" />
        );
      })}
    </svg>
  );
}

type Section<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

async function readJson<T>(res: Response): Promise<T> {
  const body: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof (body as { error: unknown }).error === "string"
        ? (body as { error: string }).error
        : res.statusText;
    throw new Error(msg);
  }
  return body as T;
}

function SectionError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="border-destructive/30 bg-destructive/5 flex flex-col gap-2 rounded-md border p-3">
      <div className="flex items-start gap-2 text-sm">
        <AlertCircle className="text-destructive mt-0.5 size-4 shrink-0" aria-hidden />
        <p>{message}</p>
      </div>
      <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
        <RefreshCw className="mr-1 size-3.5" aria-hidden />
        Retry
      </Button>
    </div>
  );
}

export function AdminDashboard() {
  const dateFrom = useAdminDateRange((s) => s.dateFrom);
  const dateTo = useAdminDateRange((s) => s.dateTo);
  const rangeMode = useAdminDateRange((s) => s.rangeMode);
  const selectedDays = useAdminDateRange((s) => s.selectedDays);
  const customFrom = useAdminDateRange((s) => s.customFrom);
  const customTo = useAdminDateRange((s) => s.customTo);
  const periodLabel = adminPeriodShortLabel({
    rangeMode,
    selectedDays,
    customFrom,
    customTo,
  });
  const comparisonLabel = adminPeriodComparisonLabel({ rangeMode, selectedDays });
  const [overview, setOverview] = useState<Section<OverviewPayload>>({
    data: null,
    loading: true,
    error: null,
  });
  const [signups, setSignups] = useState<Section<SignupsChartPayload>>({
    data: null,
    loading: true,
    error: null,
  });
  const [pipeline, setPipeline] = useState<Section<PipelinePayload>>({
    data: null,
    loading: true,
    error: null,
  });
  const [photoroom, setPhotoroom] = useState<Section<PhotoroomPayload>>({
    data: null,
    loading: true,
    error: null,
  });

  const q = useMemo(
    () => adminDateRangeQuery(dateFrom, dateTo),
    [dateFrom, dateTo],
  );

  const loadOverview = useCallback(async () => {
    setOverview((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await fetch(`/api/admin/stats/overview${q}`);
      const data = await readJson<OverviewPayload>(res);
      setOverview({ data, loading: false, error: null });
    } catch (e) {
      setOverview({
        data: null,
        loading: false,
        error: e instanceof Error ? e.message : "Failed to load",
      });
    }
  }, [q]);

  const loadSignups = useCallback(async () => {
    setSignups((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await fetch(`/api/admin/stats/signups-chart${q}`);
      const data = await readJson<SignupsChartPayload>(res);
      setSignups({ data, loading: false, error: null });
    } catch (e) {
      setSignups({
        data: null,
        loading: false,
        error: e instanceof Error ? e.message : "Failed to load",
      });
    }
  }, [q]);

  const loadPipeline = useCallback(async () => {
    setPipeline((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await fetch(`/api/admin/stats/pipeline${q}`);
      const data = await readJson<PipelinePayload>(res);
      setPipeline({ data, loading: false, error: null });
    } catch (e) {
      setPipeline({
        data: null,
        loading: false,
        error: e instanceof Error ? e.message : "Failed to load",
      });
    }
  }, [q]);

  const loadPhotoroom = useCallback(async () => {
    setPhotoroom((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await fetch(`/api/admin/stats/photoroom${q}`);
      const data = await readJson<PhotoroomPayload>(res);
      setPhotoroom({ data, loading: false, error: null });
    } catch (e) {
      setPhotoroom({
        data: null,
        loading: false,
        error: e instanceof Error ? e.message : "Failed to load",
      });
    }
  }, [q]);

  const loadAll = useCallback(() => {
    void loadOverview();
    void loadSignups();
    void loadPipeline();
    void loadPhotoroom();
  }, [loadOverview, loadSignups, loadPipeline, loadPhotoroom]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadAll();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadAll]);

  const statusAgg = useMemo(() => {
    if (!pipeline.data) return null;
    const m = new Map(pipeline.data.by_status.map((x) => [x.status, x.count]));
    const get = (s: string) => m.get(s) ?? 0;
    const completed = get("completed");
    const failed = get("failed");
    const inProgress =
      get("scraping") +
      get("extracting") +
      get("ready") +
      get("generating");
    const draft = get("draft");
    const total = completed + failed + inProgress + draft;
    const pct = (n: number) =>
      total === 0 ? 0 : Math.round((n / total) * 1000) / 10;
    return { completed, failed, inProgress, draft, total, pct };
  }, [pipeline.data]);

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-relaxed">
            Product health, pipeline, and Photoroom referral performance.
          </p>
        </div>
        <DateRangePicker />
      </div>

      {/* Funnel Analytics */}
      <FunnelChart />

      {/* Row 1 — KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {overview.error ? (
          <div className="col-span-full">
            <SectionError message={overview.error} onRetry={loadOverview} />
          </div>
        ) : overview.loading || !overview.data ? (
          <>
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i}>
                <CardHeader className="pb-2">
                  <Skeleton className="h-4 w-28" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-8 w-20" />
                  <Skeleton className="mt-2 h-3 w-16" />
                </CardContent>
              </Card>
            ))}
          </>
        ) : (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-medium">Total users</CardTitle>
                <CardDescription className="text-xs">
                  Net new signups vs {comparisonLabel}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-end justify-between gap-2">
                <span className="text-2xl font-semibold tabular-nums">
                  {overview.data.total_users.toLocaleString()}
                </span>
                <DeltaChip
                  current={overview.data.new_users_period}
                  previous={overview.data.new_users_previous_period}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-medium">New signups</CardTitle>
                <CardDescription className="text-xs">This period</CardDescription>
              </CardHeader>
              <CardContent className="flex items-end justify-between gap-2">
                <span className="text-2xl font-semibold tabular-nums">
                  {overview.data.new_users_period.toLocaleString()}
                </span>
                <DeltaChip
                  current={overview.data.new_users_period}
                  previous={overview.data.new_users_previous_period}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-medium">Active users</CardTitle>
                <CardDescription
                  className="text-xs"
                  title="Users who created a project in this window"
                >
                  Created a project in this window
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-end justify-between gap-2">
                <span className="text-2xl font-semibold tabular-nums">
                  {overview.data.active_users_period.toLocaleString()}
                </span>
                <DeltaChip
                  current={overview.data.active_users_period}
                  previous={overview.data.active_users_previous_period}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-medium">Projects created</CardTitle>
                <CardDescription className="text-xs">This period</CardDescription>
              </CardHeader>
              <CardContent className="flex items-end justify-between gap-2">
                <span className="text-2xl font-semibold tabular-nums">
                  {overview.data.projects_period.toLocaleString()}
                </span>
                <DeltaChip
                  current={overview.data.projects_period}
                  previous={overview.data.projects_previous_period}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-medium">Total assets</CardTitle>
                <CardDescription className="text-xs">All time</CardDescription>
              </CardHeader>
              <CardContent className="flex items-end justify-between gap-2">
                <span className="text-2xl font-semibold tabular-nums">
                  {overview.data.total_assets.toLocaleString()}
                </span>
                <span className="text-muted-foreground rounded-md bg-muted px-2 py-0.5 text-xs font-medium">
                  —
                </span>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-medium">Export downloads</CardTitle>
                <CardDescription className="text-xs">All time</CardDescription>
              </CardHeader>
              <CardContent className="flex items-end justify-between gap-2">
                <span className="text-2xl font-semibold tabular-nums">
                  {overview.data.total_exports.toLocaleString()}
                </span>
                <span className="text-muted-foreground rounded-md bg-muted px-2 py-0.5 text-xs font-medium">
                  —
                </span>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Row 2 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daily signups</CardTitle>
            <CardDescription className="text-xs">
              New profiles per day ({periodLabel})
            </CardDescription>
          </CardHeader>
          <CardContent>
            {signups.error ? (
              <SectionError message={signups.error} onRetry={loadSignups} />
            ) : signups.loading || !signups.data ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <SignupsSvgChart series={signups.data.data} />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pipeline success rates</CardTitle>
            <CardDescription className="text-xs">
              Projects created in this period — scrape / extract / generate
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {pipeline.error ? (
              <SectionError message={pipeline.error} onRetry={loadPipeline} />
            ) : pipeline.loading || !pipeline.data ? (
              <Skeleton className="h-32 w-full" />
            ) : (
              <>
                {(
                  [
                    ["Scrape", pipeline.data.success_rates.scrape],
                    ["Extract", pipeline.data.success_rates.extract],
                    ["Generate", pipeline.data.success_rates.generate],
                  ] as const
                ).map(([label, pct]) => (
                  <div key={label} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span>{label}</span>
                      <span className="tabular-nums">{pct}%</span>
                    </div>
                    <div className="bg-muted h-2 overflow-hidden rounded-full">
                      <div
                        className={cn(
                          "h-2 rounded-full transition-all",
                          barColor(pct),
                        )}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 3 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Project status</CardTitle>
            <CardDescription className="text-xs">All projects</CardDescription>
          </CardHeader>
          <CardContent>
            {pipeline.error ? (
              <SectionError message={pipeline.error} onRetry={loadPipeline} />
            ) : pipeline.loading || !pipeline.data || !statusAgg ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <ul className="space-y-3 text-sm">
                <li className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Completed</span>
                  <span className="font-medium tabular-nums">
                    {statusAgg.completed}{" "}
                    <span className="text-muted-foreground font-normal">
                      ({statusAgg.pct(statusAgg.completed)}%)
                    </span>
                  </span>
                </li>
                <li className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Failed</span>
                  <span className="font-medium tabular-nums">
                    {statusAgg.failed}{" "}
                    <span className="text-muted-foreground font-normal">
                      ({statusAgg.pct(statusAgg.failed)}%)
                    </span>
                  </span>
                </li>
                <li className="flex justify-between gap-2">
                  <span className="text-muted-foreground">In progress</span>
                  <span className="font-medium tabular-nums">
                    {statusAgg.inProgress}{" "}
                    <span className="text-muted-foreground font-normal">
                      ({statusAgg.pct(statusAgg.inProgress)}%)
                    </span>
                  </span>
                </li>
                <li className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Draft</span>
                  <span className="font-medium tabular-nums">
                    {statusAgg.draft}{" "}
                    <span className="text-muted-foreground font-normal">
                      ({statusAgg.pct(statusAgg.draft)}%)
                    </span>
                  </span>
                </li>
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Photoroom</CardTitle>
            <CardDescription className="text-xs">Referral funnel ({periodLabel})</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {photoroom.error ? (
              <SectionError message={photoroom.error} onRetry={loadPhotoroom} />
            ) : photoroom.loading || !photoroom.data ? (
              <Skeleton className="h-32 w-full" />
            ) : (
              <>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Panel views</span>
                  <span className="font-medium tabular-nums">
                    {photoroom.data.panel_views.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Referral clicks</span>
                  <span className="font-medium tabular-nums">
                    {photoroom.data.referral_clicks.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">CTR</span>
                  <span className="font-medium tabular-nums">
                    {photoroom.data.click_through_rate}%
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Paste-backs</span>
                  <span className="font-medium tabular-nums">
                    {photoroom.data.paste_backs.toLocaleString()}
                  </span>
                </div>
                <Link
                  href="/admin/photoroom"
                  className="text-primary hover:text-primary/90 inline-block pt-1 text-xs font-medium underline-offset-4 hover:underline"
                >
                  Full Photoroom analytics →
                </Link>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 4 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent failed projects</CardTitle>
          <CardDescription className="text-xs">
            Last 20 failures in this period
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {pipeline.error ? (
            <SectionError message={pipeline.error} onRetry={loadPipeline} />
          ) : pipeline.loading || !pipeline.data ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-xs">
                  <th className="pb-2 pr-3 font-medium">Project</th>
                  <th className="pb-2 pr-3 font-medium">User email</th>
                  <th className="pb-2 pr-3 font-medium">Source domain</th>
                  <th className="pb-2 pr-3 font-medium">Failed step</th>
                  <th className="pb-2 pr-3 font-medium">Created</th>
                  <th className="pb-2 font-medium">View</th>
                </tr>
              </thead>
              <tbody>
                {pipeline.data.recent_failures.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="text-muted-foreground py-6 text-center text-sm"
                    >
                      No failed projects.
                    </td>
                  </tr>
                ) : (
                  pipeline.data.recent_failures.map((r) => (
                    <tr key={r.project_id} className="border-border/80 border-b last:border-0">
                      <td className="py-2 pr-3 font-mono text-xs">
                        {r.project_id.slice(0, 8)}…
                      </td>
                      <td className="py-2 pr-3">{r.user_email}</td>
                      <td className="py-2 pr-3">{r.source_domain}</td>
                      <td className="py-2 pr-3 capitalize">{r.failed_step}</td>
                      <td className="text-muted-foreground py-2 pr-3 text-xs">
                        {new Date(r.created_at).toLocaleString()}
                      </td>
                      <td className="py-2">
                        <Link
                          href={`/projects/${r.project_id}`}
                          className="text-primary text-xs font-medium underline-offset-4 hover:underline"
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
