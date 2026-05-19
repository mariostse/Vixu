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
  adminPeriodShortLabel,
  useAdminDateRange,
} from "@/lib/admin/use-admin-date-range";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type PipelinePayload = {
  by_status: { status: string; count: number }[];
  by_status_period: { status: string; count: number }[];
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

function statusCount(
  rows: { status: string; count: number }[],
  status: string,
): number {
  return rows.find((r) => r.status === status)?.count ?? 0;
}

function aggregatePeriod(rows: PipelinePayload["by_status_period"]) {
  const completed = statusCount(rows, "completed");
  const failed = statusCount(rows, "failed");
  const inProgress =
    statusCount(rows, "scraping") +
    statusCount(rows, "extracting") +
    statusCount(rows, "ready") +
    statusCount(rows, "generating");
  const draft = statusCount(rows, "draft");
  const total = completed + failed + inProgress + draft;
  const pct = (n: number) =>
    total <= 0 ? 0 : Math.round((n / total) * 1000) / 10;
  return { completed, failed, inProgress, draft, total, pct };
}

function successRateCardClass(rate: number): string {
  if (rate >= 90) {
    return "border-emerald-500/40 bg-emerald-500/10 dark:bg-emerald-500/15";
  }
  if (rate >= 70) {
    return "border-amber-500/40 bg-amber-500/10 dark:bg-amber-500/15";
  }
  return "border-red-500/40 bg-red-500/10 dark:bg-red-500/15";
}

function successRateTextClass(rate: number): string {
  if (rate >= 90) return "text-emerald-800 dark:text-emerald-300";
  if (rate >= 70) return "text-amber-900 dark:text-amber-200";
  return "text-red-800 dark:text-red-300";
}

function msToSecondsLabel(ms: number): string {
  if (ms <= 0) return "—";
  return `${(ms / 1000).toFixed(1)} s`;
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1)}…`;
}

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

export default function AdminPipelinePage() {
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
  const [data, setData] = useState<PipelinePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const q = useMemo(
    () => adminDateRangeQuery(dateFrom, dateTo),
    [dateFrom, dateTo],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/stats/pipeline${q}`);
      const body = await readJson<PipelinePayload>(res);
      setData(body);
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

  const periodAgg = useMemo(() => {
    if (!data?.by_status_period) return null;
    return aggregatePeriod(data.by_status_period);
  }, [data]);

  const failureTotal = useMemo(() => {
    if (!data) return 0;
    return data.failure_breakdown.reduce((a, r) => a + r.count, 0);
  }, [data]);

  const maxFailureCount = useMemo(() => {
    if (!data?.failure_breakdown.length) return 0;
    return Math.max(...data.failure_breakdown.map((r) => r.count));
  }, [data]);

  const worstStepsDisplay = useMemo(() => {
    if (!data || maxFailureCount <= 0) return null;
    return data.failure_breakdown
      .filter((r) => r.count === maxFailureCount)
      .map((r) => r.step.charAt(0).toUpperCase() + r.step.slice(1))
      .join(", ");
  }, [data, maxFailureCount]);

  const barSegments = periodAgg
    ? [
        {
          key: "completed",
          label: "Completed",
          count: periodAgg.completed,
          widthPct: periodAgg.total ? (periodAgg.completed / periodAgg.total) * 100 : 0,
          className: "bg-emerald-500",
        },
        {
          key: "failed",
          label: "Failed",
          count: periodAgg.failed,
          widthPct: periodAgg.total ? (periodAgg.failed / periodAgg.total) * 100 : 0,
          className: "bg-red-500",
        },
        {
          key: "inProgress",
          label: "In progress",
          count: periodAgg.inProgress,
          widthPct: periodAgg.total ? (periodAgg.inProgress / periodAgg.total) * 100 : 0,
          className: "bg-sky-500",
        },
        {
          key: "draft",
          label: "Draft",
          count: periodAgg.draft,
          widthPct: periodAgg.total ? (periodAgg.draft / periodAgg.total) * 100 : 0,
          className: "bg-muted-foreground/50",
        },
      ]
    : [];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pipeline Health</h1>
          <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-relaxed">
            Step success rates, status mix for new projects, failure attribution, timings, and
            recent failed work — scoped to the selected range where noted.
          </p>
        </div>
        <DateRangePicker />
      </div>

      {error ? (
        <SectionError message={error} onRetry={load} />
      ) : loading || !data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-36 w-full rounded-lg" />
          <Skeleton className="h-40 w-full rounded-lg" />
        </div>
      ) : data ? (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-medium tracking-tight">Success rates</h2>
            <p className="text-muted-foreground -mt-1 text-xs">
              Projects created in this period ({periodLabel}) — step completion rates.
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              {(
                [
                  ["Scrape", data.success_rates.scrape],
                  ["Extract", data.success_rates.extract],
                  ["Generate", data.success_rates.generate],
                ] as const
              ).map(([label, rate]) => (
                <Card
                  key={label}
                  className={cn("border-2 transition-colors", successRateCardClass(rate))}
                >
                  <CardHeader className="pb-2">
                    <CardDescription>{label} success rate</CardDescription>
                    <CardTitle
                      className={cn(
                        "text-3xl font-semibold tabular-nums",
                        successRateTextClass(rate),
                      )}
                    >
                      {rate}%
                    </CardTitle>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium tracking-tight">Project status</h2>
            <p className="text-muted-foreground -mt-1 text-xs">
              Projects created in this period ({periodLabel}), by current status.
            </p>
            <Card>
              <CardContent className="space-y-5 pt-6">
                {periodAgg && periodAgg.total > 0 ? (
                  <>
                    <div
                      className="flex h-4 w-full overflow-hidden rounded-full bg-muted"
                      role="img"
                      aria-label="Status distribution"
                    >
                      {barSegments.map(
                        (s) =>
                          s.widthPct > 0 && (
                            <div
                              key={s.key}
                              className={cn(s.className, "min-w-px shrink-0")}
                              style={{ width: `${s.widthPct}%` }}
                              title={`${s.label}: ${s.count}`}
                            />
                          ),
                      )}
                    </div>
                    <ul className="grid gap-3 text-sm sm:grid-cols-2">
                      {barSegments.map((s) => (
                        <li key={s.key} className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2">
                            <span
                              className={cn("size-2.5 shrink-0 rounded-full", s.className)}
                              aria-hidden
                            />
                            <span className="text-muted-foreground">{s.label}</span>
                          </span>
                          <span className="font-medium tabular-nums">
                            {s.count.toLocaleString()}{" "}
                            <span className="text-muted-foreground font-normal">
                              ({periodAgg.pct(s.count)}%)
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    No projects created in this range.
                  </p>
                )}
              </CardContent>
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium tracking-tight">Failure breakdown</h2>
            <p className="text-muted-foreground -mt-1 text-xs">
              Failed projects (updated in this window) attributed to the first broken step.
            </p>
            <Card>
              <CardContent className="overflow-x-auto pt-4 pb-2">
                {failureTotal === 0 ? (
                  <p className="text-muted-foreground text-sm">No failures in this range.</p>
                ) : (
                  <table className="w-full min-w-[420px] text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          Step
                        </th>
                        <th className="text-muted-foreground p-2 text-right text-xs font-medium">
                          Failed count
                        </th>
                        <th className="text-muted-foreground p-2 text-right text-xs font-medium">
                          % of all failures
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.failure_breakdown.map((row) => {
                        const pctF =
                          failureTotal > 0
                            ? Math.round((row.count / failureTotal) * 1000) / 10
                            : 0;
                        const isWorst = row.count === maxFailureCount && maxFailureCount > 0;
                        return (
                          <tr
                            key={row.step}
                            className={cn(
                              "border-b last:border-0",
                              isWorst && "bg-amber-500/12 font-medium",
                            )}
                          >
                            <td className="p-2 capitalize">{row.step}</td>
                            <td className="p-2 text-right tabular-nums">
                              {row.count.toLocaleString()}
                            </td>
                            <td className="p-2 text-right tabular-nums">{pctF}%</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
                {worstStepsDisplay ? (
                  <p className="text-muted-foreground mt-4 border-t pt-4 text-sm">
                    Worst step
                    {worstStepsDisplay.includes(",") ? "s" : ""}:{" "}
                    <span className="text-foreground font-medium">{worstStepsDisplay}</span>{" "}
                    ({maxFailureCount.toLocaleString()} failure
                    {maxFailureCount === 1 ? "" : "s"}).
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium tracking-tight">Average durations</h2>
            <p className="text-muted-foreground -mt-1 text-xs">
              Averages from snapshot timestamps and completed generations in this window.
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Avg scrape time</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {msToSecondsLabel(data.avg_scrape_ms)}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Avg extract time</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {msToSecondsLabel(data.avg_extract_ms)}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Avg generate time</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {msToSecondsLabel(data.avg_generate_ms)}
                  </CardTitle>
                </CardHeader>
              </Card>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium tracking-tight">Recent failed projects</h2>
            <p className="text-muted-foreground -mt-1 text-xs">
              Last 20 failures with{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-[10px]">updated_at</code> in
              this window, newest first.
            </p>
            <Card>
              <CardContent className="overflow-x-auto pt-4 pb-2">
                {data.recent_failures.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No failed projects in this range.</p>
                ) : (
                  <table className="w-full min-w-[880px] text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          Project ID
                        </th>
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          User email
                        </th>
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          Source domain
                        </th>
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          Failed step
                        </th>
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          Error message
                        </th>
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          Failed at
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recent_failures.map((r) => {
                        const failedAt = r.failed_at ?? r.created_at;
                        const err = r.error_message?.trim() ?? "";
                        return (
                          <tr key={r.project_id} className="border-b last:border-0">
                            <td className="p-2 align-top">
                              <Link
                                href={`/projects/${r.project_id}`}
                                className="text-primary font-mono text-xs underline-offset-4 hover:underline"
                              >
                                {r.project_id}
                              </Link>
                            </td>
                            <td className="max-w-[160px] truncate p-2 align-top">{r.user_email}</td>
                            <td className="max-w-[140px] truncate p-2 align-top">
                              {r.source_domain}
                            </td>
                            <td className="p-2 align-top capitalize">{r.failed_step}</td>
                            <td
                              className="text-muted-foreground max-w-[280px] truncate p-2 align-top text-xs"
                              title={err || undefined}
                            >
                              {err ? truncate(err, 120) : "—"}
                            </td>
                            <td
                              className="text-muted-foreground whitespace-nowrap p-2 align-top text-xs"
                              title={new Date(failedAt).toLocaleString()}
                            >
                              {new Date(failedAt).toLocaleString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </section>
        </>
      ) : null}
    </div>
  );
}
