"use client";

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
  useAdminDateRange,
} from "@/lib/admin/use-admin-date-range";
import { Skeleton } from "@/components/ui/skeleton";

type PhotoroomStatsPayload = {
  panel_views: number;
  referral_clicks: number;
  click_through_rate: number;
  paste_backs: number;
  upsell_views: number;
  upsell_clicks: number;
  upsell_clicks_try_free: number;
  upsell_clicks_api_link: number;
  upsell_dismissals: number;
  upsell_ctr: number;
  by_touchpoint: { touchpoint: string; views: number; clicks: number; ctr: number }[];
  daily_chart: { date: string; views: number; clicks: number }[];
};

function pct(num: number, den: number): number {
  if (den <= 0) return 0;
  return Math.round((num / den) * 1000) / 10;
}

function formatTouchpoint(slug: string): string {
  if (slug === "unknown") return "Unknown";
  return slug
    .split(/[-_]/g)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function utcDayKeysFromRange(dateFrom: string, dateTo: string): string[] {
  const keys: string[] = [];
  const start = new Date(dateFrom);
  const end = new Date(dateTo);
  const c = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()),
  );
  const endDay = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()),
  );
  while (c <= endDay) {
    keys.push(c.toISOString().slice(0, 10));
    c.setUTCDate(c.getUTCDate() + 1);
  }
  return keys;
}

function fillDailySeries(
  dateFrom: string,
  dateTo: string,
  chart: PhotoroomStatsPayload["daily_chart"],
): { date: string; views: number; clicks: number }[] {
  const map = new Map(chart.map((d) => [d.date, d]));
  return utcDayKeysFromRange(dateFrom, dateTo).map((date) => {
    const row = map.get(date);
    return { date, views: row?.views ?? 0, clicks: row?.clicks ?? 0 };
  });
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

/**
 * TODO: Replace with Recharts (LineChart + Tooltip) when the dependency is added
 * for richer interactions (hover values, brush, responsive container polish).
 */
function PhotoroomDailyDualLineChart({
  series,
}: {
  series: { date: string; views: number; clicks: number }[];
}) {
  if (series.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">No daily data in this range.</p>
    );
  }

  const w = 560;
  const h = 220;
  const padL = 36;
  const padR = 12;
  const padT = 16;
  const padB = 36;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const maxY = Math.max(
    1,
    ...series.map((d) => Math.max(d.views, d.clicks)),
  );

  const xAt = (i: number) =>
    padL + innerW * (series.length <= 1 ? 0.5 : i / (series.length - 1));
  const yAt = (v: number) => padT + innerH - (innerH * v) / maxY;

  const pathViews = series
    .map((d, i) => `${i === 0 ? "M" : "L"} ${xAt(i)},${yAt(d.views)}`)
    .join(" ");
  const pathClicks = series
    .map((d, i) => `${i === 0 ? "M" : "L"} ${xAt(i)},${yAt(d.clicks)}`)
    .join(" ");

  const tickEvery = Math.max(1, Math.ceil(series.length / 6));

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="h-auto w-full max-w-full"
      role="img"
      aria-label="Panel views and referral clicks by day"
    >
      <rect x={0} y={0} width={w} height={h} className="fill-muted/20" rx={8} />
      <text x={padL} y={14} className="fill-muted-foreground text-[10px]">
        Count (max {maxY})
      </text>
      <path
        d={pathViews}
        fill="none"
        className="stroke-primary"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={pathClicks}
        fill="none"
        className="stroke-amber-500"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {series.map((d, i) => (
        <g key={d.date}>
          <circle
            cx={xAt(i)}
            cy={yAt(d.views)}
            r={3}
            className="fill-primary stroke-background"
            strokeWidth={1}
          />
          <circle
            cx={xAt(i)}
            cy={yAt(d.clicks)}
            r={3}
            className="fill-amber-500 stroke-background"
            strokeWidth={1}
          />
        </g>
      ))}
      {series.map((d, i) =>
        i % tickEvery === 0 || i === series.length - 1 ? (
          <text
            key={`t-${d.date}`}
            x={xAt(i)}
            y={h - 10}
            textAnchor="middle"
            className="fill-muted-foreground text-[9px]"
          >
            {d.date.slice(5)}
          </text>
        ) : null,
      )}
      <g transform={`translate(${w - padR - 120}, ${padT + 4})`}>
        <line x1={0} y1={4} x2={14} y2={4} className="stroke-primary" strokeWidth={2} />
        <text x={18} y={8} className="fill-foreground text-[10px]">
          Panel views
        </text>
        <line x1={0} y1={18} x2={14} y2={18} className="stroke-amber-500" strokeWidth={2} />
        <text x={18} y={22} className="fill-foreground text-[10px]">
          Referral clicks
        </text>
      </g>
    </svg>
  );
}

export default function AdminPhotoroomPage() {
  const dateFrom = useAdminDateRange((s) => s.dateFrom);
  const dateTo = useAdminDateRange((s) => s.dateTo);
  const [stats, setStats] = useState<{
    data: PhotoroomStatsPayload | null;
    loading: boolean;
    error: string | null;
  }>({ data: null, loading: true, error: null });

  const q = useMemo(
    () => adminDateRangeQuery(dateFrom, dateTo),
    [dateFrom, dateTo],
  );

  const load = useCallback(async () => {
    setStats((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await fetch(`/api/admin/stats/photoroom${q}`);
      const data = await readJson<PhotoroomStatsPayload>(res);
      setStats({ data, loading: false, error: null });
    } catch (e) {
      setStats({
        data: null,
        loading: false,
        error: e instanceof Error ? e.message : "Failed to load",
      });
    }
  }, [q]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

  const dailyFilled = useMemo(
    () =>
      stats.data ? fillDailySeries(dateFrom, dateTo, stats.data.daily_chart) : [],
    [stats.data, dateFrom, dateTo],
  );

  const touchRows = useMemo(() => {
    if (!stats.data) return [];
    return stats.data.by_touchpoint.map((row) => ({
      ...row,
      ctr: typeof row.ctr === "number" ? row.ctr : pct(row.clicks, row.views),
    }));
  }, [stats.data]);

  const touchInsight = useMemo(() => {
    if (!stats.data || stats.data.referral_clicks <= 0) return null;
    const top = [...stats.data.by_touchpoint].sort((a, b) => b.clicks - a.clicks)[0];
    if (!top || top.clicks <= 0) return null;
    const share = pct(top.clicks, stats.data.referral_clicks);
    return `${formatTouchpoint(top.touchpoint)} drives ${share}% of referral clicks.`;
  }, [stats.data]);

  const pasteBackPct = useMemo(() => {
    if (!stats.data || stats.data.referral_clicks <= 0) return null;
    return pct(stats.data.paste_backs, stats.data.referral_clicks);
  }, [stats.data]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Photoroom Referrals</h1>
          <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-relaxed">
            Track how users are directed to Photoroom from Vixu.
          </p>
        </div>
        <DateRangePicker />
      </div>

      {stats.error ? (
        <SectionError message={stats.error} onRetry={load} />
      ) : stats.loading || !stats.data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
      ) : stats.data ? (
        <>
          {/* Section 1 — KPIs */}
          <section className="space-y-3">
            <h2 className="text-sm font-medium tracking-tight">Overview</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Panel views</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {stats.data.panel_views.toLocaleString()}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Referral clicks</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {stats.data.referral_clicks.toLocaleString()}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Click-through rate</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {stats.data.click_through_rate}%
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Paste-backs</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {stats.data.paste_backs.toLocaleString()}
                  </CardTitle>
                  <p className="text-muted-foreground pt-1 text-xs leading-snug">
                    Users who returned after clicking the referral.
                  </p>
                </CardHeader>
              </Card>
            </div>
          </section>

          {/* Section 2 — Daily chart */}
          <section className="space-y-3">
            <div>
              <h2 className="text-sm font-medium tracking-tight">Daily trend</h2>
              <p className="text-muted-foreground mt-1 text-xs">
                Panel views vs referral clicks (UTC days).
              </p>
            </div>
            <Card>
              <CardContent className="pt-6">
                <PhotoroomDailyDualLineChart series={dailyFilled} />
              </CardContent>
            </Card>
          </section>

          {/* Section 3 — Touchpoint table */}
          <section className="space-y-3">
            <h2 className="text-sm font-medium tracking-tight">Touchpoint breakdown</h2>
            <Card>
              <CardContent className="pt-6">
                {touchRows.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No touchpoint data yet.</p>
                ) : (
                  <div className="relative w-full overflow-x-auto">
                    <table className="w-full caption-bottom text-sm">
                      <thead className="border-b [&_tr]:border-b">
                        <tr className="hover:bg-muted/50 border-b transition-colors">
                          <th className="text-foreground h-10 px-2 text-left align-middle font-medium">
                            Touchpoint
                          </th>
                          <th className="text-foreground h-10 px-2 text-right align-middle font-medium">
                            Views
                          </th>
                          <th className="text-foreground h-10 px-2 text-right align-middle font-medium">
                            Clicks
                          </th>
                          <th className="text-foreground h-10 px-2 text-right align-middle font-medium">
                            CTR
                          </th>
                        </tr>
                      </thead>
                      <tbody className="[&_tr:last-child]:border-0">
                        {touchRows.map((row) => (
                          <tr
                            key={row.touchpoint}
                            className="hover:bg-muted/50 border-b transition-colors"
                          >
                            <td className="p-2 align-middle font-medium">
                              {formatTouchpoint(row.touchpoint)}
                            </td>
                            <td className="p-2 text-right align-middle tabular-nums">
                              {row.views.toLocaleString()}
                            </td>
                            <td className="p-2 text-right align-middle tabular-nums">
                              {row.clicks.toLocaleString()}
                            </td>
                            <td className="p-2 text-right align-middle tabular-nums">{row.ctr}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {touchInsight ? (
                  <p className="text-muted-foreground mt-4 border-t pt-4 text-sm leading-relaxed">
                    {touchInsight}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </section>

          {/* Section 4 — Export upsell */}
          <section className="space-y-3">
            <h2 className="text-sm font-medium tracking-tight">Export upsell</h2>
            <p className="text-muted-foreground -mt-1 text-xs">
              From <code className="rounded bg-muted px-1 py-0.5 text-[10px]">analytics_events</code>{" "}
              (<code className="rounded bg-muted px-1 py-0.5 text-[10px]">event_name</code> +{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-[10px]">properties.content</code>
              ).
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="text-xs">Upsell views</CardDescription>
                  <CardTitle className="text-xl tabular-nums">
                    {stats.data.upsell_views.toLocaleString()}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="text-xs">Upsell clicks (try-free)</CardDescription>
                  <CardTitle className="text-xl tabular-nums">
                    {stats.data.upsell_clicks_try_free.toLocaleString()}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="text-xs">Upsell clicks (api-link)</CardDescription>
                  <CardTitle className="text-xl tabular-nums">
                    {stats.data.upsell_clicks_api_link.toLocaleString()}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="text-xs">Dismissals</CardDescription>
                  <CardTitle className="text-xl tabular-nums">
                    {stats.data.upsell_dismissals.toLocaleString()}
                  </CardTitle>
                </CardHeader>
              </Card>
            </div>
          </section>

          {/* Section 5 — Paste-back conversion */}
          <section className="space-y-3">
            <h2 className="text-sm font-medium tracking-tight">Paste-back conversion</h2>
            <Card>
              <CardContent className="pt-6 text-sm leading-relaxed">
                {stats.data.paste_backs === 0 ? (
                  <p className="text-muted-foreground">No paste-backs recorded yet.</p>
                ) : pasteBackPct !== null ? (
                  <p>
                    <span className="font-medium tabular-nums">{pasteBackPct}%</span> of users who
                    clicked the referral returned and pasted an enhanced image.
                  </p>
                ) : (
                  <p className="text-muted-foreground">
                    Not enough referral clicks to compute conversion in this range.
                  </p>
                )}
              </CardContent>
            </Card>
          </section>
        </>
      ) : null}
    </div>
  );
}
