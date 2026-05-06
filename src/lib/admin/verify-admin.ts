import { NextResponse } from "next/server";
import type { User, SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";

export type AdminContext = {
  user: User;
  admin: SupabaseClient;
};

export function parseAdminDays(searchParams: URLSearchParams): number {
  const raw = searchParams.get("days");
  const n = raw === null ? 30 : Number(raw);
  if (n === 7 || n === 30 || n === 90) return n;
  return 30;
}

export function periodBounds(days: number): { start: Date; end: Date } {
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - days);
  return { start, end };
}

export type AdminPeriodBounds = {
  start: Date;
  end: Date;
  startISO: string;
  endISO: string;
  prevStartISO: string;
  prevEndISO: string;
};

/** Max custom range span (UTC) to avoid unbounded scans on crafted query strings. */
const MAX_ADMIN_RANGE_MS = 366 * 24 * 60 * 60 * 1000;

/**
 * Resolves [start, end] for admin stats.
 * Prefer `dateFrom` + `dateTo` (ISO-8601); otherwise falls back to `days` (7|30|90).
 * Previous comparison window mirrors the current span (same duration ending at `start`).
 */
export function parseAdminPeriod(searchParams: URLSearchParams): AdminPeriodBounds {
  const fromStr = searchParams.get("dateFrom");
  const toStr = searchParams.get("dateTo");
  if (fromStr && toStr) {
    let start = new Date(fromStr);
    const end = new Date(toStr);
    if (
      Number.isFinite(start.getTime()) &&
      Number.isFinite(end.getTime()) &&
      start.getTime() <= end.getTime()
    ) {
      let periodMs = end.getTime() - start.getTime();
      if (periodMs > MAX_ADMIN_RANGE_MS) {
        start = new Date(end.getTime() - MAX_ADMIN_RANGE_MS);
        periodMs = MAX_ADMIN_RANGE_MS;
      }
      const prevEnd = new Date(start.getTime());
      const prevStart = new Date(start.getTime() - periodMs);
      return {
        start,
        end,
        startISO: start.toISOString(),
        endISO: end.toISOString(),
        prevStartISO: prevStart.toISOString(),
        prevEndISO: prevEnd.toISOString(),
      };
    }
  }

  const days = parseAdminDays(searchParams);
  const { start, end } = periodBounds(days);
  const prevEnd = new Date(start);
  const prevStart = new Date(prevEnd);
  prevStart.setUTCDate(prevStart.getUTCDate() - days);
  return {
    start,
    end,
    startISO: start.toISOString(),
    endISO: end.toISOString(),
    prevStartISO: prevStart.toISOString(),
    prevEndISO: prevEnd.toISOString(),
  };
}

export function chunkArray<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

export function isAdminContext(
  v: AdminContext | NextResponse,
): v is AdminContext {
  return !(v instanceof NextResponse);
}

/**
 * Verifies the current session user is an admin:
 * - `ADMIN_USER_IDS` (comma-separated auth user UUIDs), or
 * - `profiles.is_admin = true`
 *
 * On success returns `{ user, admin }` with the service-role client for queries.
 */
export async function requireAdmin(): Promise<AdminContext | NextResponse> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let admin: SupabaseClient;
  try {
    admin = createServiceClient();
  } catch {
    return NextResponse.json(
      { error: "Server misconfigured" },
      { status: 500 },
    );
  }

  const envIds =
    process.env.ADMIN_USER_IDS?.split(",").map((s) => s.trim()).filter(Boolean) ??
    [];
  if (envIds.includes(user.id)) {
    return { user, admin };
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.is_admin) {
    return { user, admin };
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}
