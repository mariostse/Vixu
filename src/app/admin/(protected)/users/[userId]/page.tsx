"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { DateRangePicker } from "@/components/admin/DateRangePicker";
import {
  adminDateRangeQuery,
  useAdminDateRange,
} from "@/lib/admin/use-admin-date-range";
import { cn } from "@/lib/utils";

type ProjectRow = {
  id: string;
  status: string;
  source_url: string;
  source_domain: string | null;
  product_title: string | null;
  created_at: string;
  updated_at: string;
  asset_count: number;
};

type AnalyticsRow = {
  id: string;
  event_name: string;
  properties: Record<string, unknown>;
  created_at: string;
};

type UserDetailPayload = {
  profile: Record<string, unknown> | null;
  auth: {
    id: string;
    email: string | null;
    created_at: string;
    last_sign_in_at: string | null;
  };
  summary: {
    project_count: number;
    asset_count: number;
    export_count: number;
    photoroom_clicks: number;
  };
  projects: ProjectRow[];
  analytics_events: AnalyticsRow[];
};

function domainFromProject(p: ProjectRow): string {
  if (p.source_domain?.trim()) return p.source_domain;
  try {
    return new URL(p.source_url).hostname;
  } catch {
    return "—";
  }
}

function statusBadgeVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "completed") return "default";
  if (status === "failed") return "destructive";
  return "secondary";
}

function summarizeProperties(props: unknown): string {
  if (props === null || typeof props !== "object" || Array.isArray(props)) {
    return "—";
  }
  const o = props as Record<string, unknown>;
  const keys = Object.keys(o);
  if (keys.length === 0) return "—";
  const parts = keys.slice(0, 6).map((k) => {
    const v = o[k];
    let sv: string;
    if (v === null || v === undefined) sv = "";
    else if (typeof v === "string") sv = v;
    else if (typeof v === "number" || typeof v === "boolean") sv = String(v);
    else sv = JSON.stringify(v);
    const trimmed = sv.length > 48 ? `${sv.slice(0, 45)}…` : sv;
    return `${k}: ${trimmed}`;
  });
  return parts.join(" · ");
}

function isPhotoroomEvent(name: string): boolean {
  return name.startsWith("photoroom_");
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

export default function AdminUserDetailPage() {
  const params = useParams();
  const userId = typeof params.userId === "string" ? params.userId : "";

  const dateFrom = useAdminDateRange((s) => s.dateFrom);
  const dateTo = useAdminDateRange((s) => s.dateTo);
  const q = useMemo(
    () => adminDateRangeQuery(dateFrom, dateTo),
    [dateFrom, dateTo],
  );

  const [data, setData] = useState<UserDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(userId)}${q}`,
      );
      const body = await readJson<UserDetailPayload>(res);
      setData(body);
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [userId, q]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

  const headingEmail = useMemo(() => {
    if (!data) return "User";
    const pe =
      data.profile &&
      typeof data.profile === "object" &&
      "email" in data.profile &&
      typeof (data.profile as { email: unknown }).email === "string"
        ? (data.profile as { email: string }).email
        : undefined;
    return data.auth.email ?? pe ?? "User";
  }, [data]);
  const joinDateLabel = data?.auth.created_at
    ? new Date(data.auth.created_at).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  const showBodySkeleton = loading || !data;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <Link
            href="/admin/users"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "-ml-2 inline-flex h-8 px-2 text-muted-foreground",
            )}
          >
            ← All users
          </Link>
          {loading ? (
            <div className="space-y-2 pt-2">
              <Skeleton className="h-9 w-64 max-w-full" />
              <Skeleton className="h-5 w-48" />
            </div>
          ) : data ? (
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">{headingEmail}</h1>
              {joinDateLabel ? (
                <p className="text-muted-foreground mt-1 text-sm">
                  Joined {joinDateLabel}
                </p>
              ) : null}
            </div>
          ) : error ? (
            <h1 className="text-2xl font-semibold tracking-tight">User</h1>
          ) : null}
        </div>
        <DateRangePicker />
      </div>

      {error ? (
        <SectionError message={error} onRetry={load} />
      ) : showBodySkeleton ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      ) : data ? (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-medium tracking-tight">Overview</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Projects</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {data.summary.project_count.toLocaleString()}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Assets</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {data.summary.asset_count.toLocaleString()}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Exports</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {data.summary.export_count.toLocaleString()}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Photoroom clicks</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {data.summary.photoroom_clicks.toLocaleString()}
                  </CardTitle>
                </CardHeader>
              </Card>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium tracking-tight">Projects</h2>
            {data.projects.length === 0 ? (
              <EmptyState
                title="No projects"
                description="This user has not created a project yet."
              />
            ) : (
              <Card>
                <CardContent className="overflow-x-auto pt-4 pb-2">
                  <table className="w-full min-w-[640px] caption-bottom text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          Product title
                        </th>
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          Source domain
                        </th>
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          Status
                        </th>
                        <th className="text-muted-foreground p-2 text-right text-xs font-medium">
                          Assets
                        </th>
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          Created at
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.projects.map((p) => (
                        <tr
                          key={p.id}
                          role="link"
                          tabIndex={0}
                          className="hover:bg-muted/40 cursor-pointer border-b transition-colors last:border-0"
                          onClick={() => {
                            window.open(`/projects/${p.id}`, "_blank", "noopener,noreferrer");
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              window.open(`/projects/${p.id}`, "_blank", "noopener,noreferrer");
                            }
                          }}
                        >
                          <td className="max-w-[220px] truncate p-2 align-middle font-medium">
                            {p.product_title?.trim() || "Untitled"}
                          </td>
                          <td className="text-muted-foreground max-w-[180px] truncate p-2 align-middle">
                            {domainFromProject(p)}
                          </td>
                          <td className="p-2 align-middle">
                            <Badge variant={statusBadgeVariant(p.status)}>{p.status}</Badge>
                          </td>
                          <td className="p-2 text-right align-middle tabular-nums">
                            {p.asset_count.toLocaleString()}
                          </td>
                          <td className="text-muted-foreground p-2 align-middle">
                            {new Date(p.created_at).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium tracking-tight">Recent events</h2>
            <p className="text-muted-foreground -mt-1 text-xs">
              Latest analytics events for this user in the selected range (UTC).
            </p>
            {data.analytics_events.length === 0 ? (
              <EmptyState
                title="No events"
                description="No analytics events in this period."
              />
            ) : (
              <Card>
                <CardContent className="overflow-x-auto pt-4 pb-2">
                  <table className="w-full min-w-[720px] caption-bottom text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          Event
                        </th>
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          Summary
                        </th>
                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">
                          When
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.analytics_events.map((ev) => (
                        <tr key={ev.id} className="border-b last:border-0">
                          <td className="p-2 align-middle">
                            <Badge variant={isPhotoroomEvent(ev.event_name) ? "default" : "outline"}>
                              {ev.event_name}
                            </Badge>
                          </td>
                          <td className="text-muted-foreground max-w-[360px] truncate p-2 align-middle text-xs">
                            {summarizeProperties(ev.properties)}
                          </td>
                          <td className="text-muted-foreground p-2 align-middle text-xs">
                            {formatDistanceToNow(new Date(ev.created_at), { addSuffix: true })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
