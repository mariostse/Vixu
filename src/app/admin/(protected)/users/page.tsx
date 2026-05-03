"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Download,
  RefreshCw,
  Search,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DateRangePicker } from "@/components/admin/DateRangePicker";
import {
  adminDateRangeQuery,
  useAdminDateRange,
} from "@/lib/admin/use-admin-date-range";
import { cn } from "@/lib/utils";

type AdminUserRow = {
  user_id: string;
  email: string;
  created_at: string;
  project_count: number;
  asset_count: number;
  export_count: number;
  last_active: string | null;
  photoroom_clicks: number;
};

type SortKey =
  | "email"
  | "signed_up"
  | "projects"
  | "assets"
  | "exports"
  | "last_active"
  | "photoroom_clicks";

type SortDir = "asc" | "desc";

const PAGE_SIZE = 25;

function parseTime(iso: string | null | undefined): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : 0;
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function utcDateYmdFromIso(iso: string | null | undefined): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  return new Date(t).toISOString().slice(0, 10);
}

function localCalendarYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return csvEscape(value);
  if (typeof value === "number" && Number.isFinite(value)) return csvEscape(String(value));
  if (typeof value === "boolean") return csvEscape(value ? "true" : "false");
  if (typeof value === "bigint") return csvEscape(String(value));
  return csvEscape(
    (() => {
      try {
        return JSON.stringify(value);
      } catch {
        return "";
      }
    })(),
  );
}

function downloadUsersCsv(rows: AdminUserRow[]) {
  const header = [
    "Email",
    "Signed up",
    "Projects",
    "Assets",
    "Exports",
    "Last active",
    "Photoroom clicks",
  ];
  const lines = [
    header.join(","),
    ...rows.map((r) =>
      [
        csvCell(r.email),
        csvCell(utcDateYmdFromIso(r.created_at)),
        csvCell(r.project_count),
        csvCell(r.asset_count),
        csvCell(r.export_count),
        csvCell(utcDateYmdFromIso(r.last_active)),
        csvCell(r.photoroom_clicks),
      ].join(","),
    ),
  ];
  const blob = new Blob(["\ufeff", lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `vixu-users-${localCalendarYmd(new Date())}.csv`;
  a.click();
  URL.revokeObjectURL(url);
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

function SortHeader({
  label,
  active,
  dir,
  onClick,
  align = "left",
}: {
  label: string;
  active: boolean;
  dir: SortDir;
  onClick: () => void;
  align?: "left" | "right";
}) {
  return (
    <th scope="col" className={cn("p-2 align-middle font-medium", align === "right" && "text-right")}>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "hover:text-foreground inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-left text-xs transition-colors",
          active ? "text-foreground" : "text-muted-foreground",
          align === "right" && "ml-auto",
        )}
      >
        {label}
        {active ? (
          dir === "asc" ? (
            <ArrowUp className="size-3.5 shrink-0 opacity-80" aria-hidden />
          ) : (
            <ArrowDown className="size-3.5 shrink-0 opacity-80" aria-hidden />
          )
        ) : null}
      </button>
    </th>
  );
}

export default function AdminUsersPage() {
  const dateFrom = useAdminDateRange((s) => s.dateFrom);
  const dateTo = useAdminDateRange((s) => s.dateTo);
  const q = useMemo(
    () => adminDateRangeQuery(dateFrom, dateTo),
    [dateFrom, dateTo],
  );

  const [users, setUsers] = useState<AdminUserRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("signed_up");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users${q}`);
      const data = await readJson<{ users: AdminUserRow[] }>(res);
      setUsers(data.users);
    } catch (e) {
      setUsers(null);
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

  const onSort = useCallback(
    (key: SortKey) => {
      setPage(0);
      if (sortKey === key) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortKey(key);
        const descFirst: SortKey[] = [
          "signed_up",
          "projects",
          "assets",
          "exports",
          "last_active",
          "photoroom_clicks",
        ];
        setSortDir(descFirst.includes(key) ? "desc" : "asc");
      }
    },
    [sortKey],
  );

  const filteredSorted = useMemo(() => {
    const list = users ?? [];
    const q = query.trim().toLowerCase();
    const filtered = q
      ? list.filter((u) => (u.email || "").toLowerCase().includes(q))
      : list;

    const cmp = (a: AdminUserRow, b: AdminUserRow): number => {
      const dir = sortDir === "asc" ? 1 : -1;
      switch (sortKey) {
        case "email":
          return dir * (a.email || "").localeCompare(b.email || "", undefined, {
            sensitivity: "base",
          });
        case "signed_up":
          return dir * (parseTime(a.created_at) - parseTime(b.created_at));
        case "projects":
          return dir * (a.project_count - b.project_count);
        case "assets":
          return dir * (a.asset_count - b.asset_count);
        case "exports":
          return dir * (a.export_count - b.export_count);
        case "last_active":
          return dir * (parseTime(a.last_active) - parseTime(b.last_active));
        case "photoroom_clicks":
          return dir * (a.photoroom_clicks - b.photoroom_clicks);
        default:
          return 0;
      }
    };

    return [...filtered].sort(cmp);
  }, [users, query, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredSorted.length / PAGE_SIZE));
  const maxPageIndex = totalPages - 1;
  const safePage = Math.min(page, maxPageIndex);

  const pageRows = useMemo(() => {
    const start = safePage * PAGE_SIZE;
    return filteredSorted.slice(start, start + PAGE_SIZE);
  }, [filteredSorted, safePage]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
          <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-relaxed">
            Browse accounts, activity, and Photoroom referral engagement.
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <DateRangePicker />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!filteredSorted.length}
            onClick={() => {
              if (filteredSorted.length) downloadUsersCsv(filteredSorted);
            }}
          >
            <Download className="mr-1.5 size-3.5" aria-hidden />
            Export CSV
          </Button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
          aria-hidden
        />
        <Input
          className="pl-9"
          placeholder="Search by email…"
          value={query}
          onChange={(e) => {
            setPage(0);
            setQuery(e.target.value);
          }}
          aria-label="Filter users by email"
        />
      </div>

      {error ? (
        <SectionError message={error} onRetry={load} />
      ) : loading ? (
        <Card>
          <CardContent className="space-y-3 pt-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </CardContent>
        </Card>
      ) : users && users.length === 0 ? (
        <EmptyState
          title="No users yet"
          description="When people sign up, they will appear in this list."
        />
      ) : users ? (
        <>
          {filteredSorted.length === 0 ? (
            <EmptyState
              title="No matches"
              description="Try a different email search."
            />
          ) : (
            <Card>
              <CardContent className="overflow-x-auto pt-4 pb-2">
                <table className="w-full min-w-[720px] caption-bottom text-sm">
                  <thead>
                    <tr className="border-b">
                      <SortHeader
                        label="Email"
                        active={sortKey === "email"}
                        dir={sortDir}
                        onClick={() => onSort("email")}
                      />
                      <SortHeader
                        label="Signed up"
                        active={sortKey === "signed_up"}
                        dir={sortDir}
                        onClick={() => onSort("signed_up")}
                      />
                      <SortHeader
                        label="Projects"
                        active={sortKey === "projects"}
                        dir={sortDir}
                        onClick={() => onSort("projects")}
                        align="right"
                      />
                      <SortHeader
                        label="Assets"
                        active={sortKey === "assets"}
                        dir={sortDir}
                        onClick={() => onSort("assets")}
                        align="right"
                      />
                      <SortHeader
                        label="Exports"
                        active={sortKey === "exports"}
                        dir={sortDir}
                        onClick={() => onSort("exports")}
                        align="right"
                      />
                      <SortHeader
                        label="Last active"
                        active={sortKey === "last_active"}
                        dir={sortDir}
                        onClick={() => onSort("last_active")}
                      />
                      <SortHeader
                        label="Photoroom clicks"
                        active={sortKey === "photoroom_clicks"}
                        dir={sortDir}
                        onClick={() => onSort("photoroom_clicks")}
                        align="right"
                      />
                      <th className="text-muted-foreground p-2 text-right text-xs font-medium">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((u) => {
                      const signed = u.created_at
                        ? formatDistanceToNow(new Date(u.created_at), { addSuffix: true })
                        : "—";
                      const signedFull = u.created_at
                        ? new Date(u.created_at).toLocaleString()
                        : "";
                      const last = u.last_active
                        ? formatDistanceToNow(new Date(u.last_active), { addSuffix: true })
                        : "—";
                      const lastFull = u.last_active
                        ? new Date(u.last_active).toLocaleString()
                        : "Never";
                      return (
                        <tr key={u.user_id} className="hover:bg-muted/40 border-b last:border-0">
                          <td className="max-w-[200px] truncate p-2 align-middle font-medium">
                            {u.email || "—"}
                          </td>
                          <td className="text-muted-foreground p-2 align-middle" title={signedFull}>
                            {signed}
                          </td>
                          <td className="p-2 text-right align-middle tabular-nums">
                            {u.project_count.toLocaleString()}
                          </td>
                          <td className="p-2 text-right align-middle tabular-nums">
                            {u.asset_count.toLocaleString()}
                          </td>
                          <td className="p-2 text-right align-middle tabular-nums">
                            {u.export_count.toLocaleString()}
                          </td>
                          <td className="text-muted-foreground p-2 align-middle" title={lastFull}>
                            {last}
                          </td>
                          <td className="p-2 text-right align-middle tabular-nums">
                            {u.photoroom_clicks.toLocaleString()}
                          </td>
                          <td className="p-2 text-right align-middle">
                            <Link
                              href={`/admin/users/${u.user_id}`}
                              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-8")}
                            >
                              View
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {filteredSorted.length > 0 ? (
            <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-3 text-sm">
              <p>
                Showing{" "}
                <span className="text-foreground font-medium tabular-nums">
                  {safePage * PAGE_SIZE + 1}
                </span>
                –
                <span className="text-foreground font-medium tabular-nums">
                  {Math.min((safePage + 1) * PAGE_SIZE, filteredSorted.length)}
                </span>{" "}
                of{" "}
                <span className="text-foreground font-medium tabular-nums">
                  {filteredSorted.length}
                </span>
                {query.trim() ? ` (filtered from ${users.length})` : null}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 0}
                  onClick={() => setPage(safePage - 1)}
                >
                  Previous
                </Button>
                <span className="text-muted-foreground text-xs tabular-nums">
                  Page {safePage + 1} / {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage >= maxPageIndex}
                  onClick={() => setPage(safePage + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
