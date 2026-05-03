import { NextResponse } from "next/server";
import {
  isAdminContext,
  parseAdminPeriod,
  requireAdmin,
} from "@/lib/admin/verify-admin";

export const dynamic = "force-dynamic";

function dayKeyUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  const ctx = await requireAdmin();
  if (!isAdminContext(ctx)) return ctx;
  const { admin } = ctx;

  const url = new URL(request.url);
  const { startISO, endISO, start, end } = parseAdminPeriod(url.searchParams);

  const { data: profiles, error } = await admin
    .from("profiles")
    .select("created_at")
    .gte("created_at", startISO)
    .lte("created_at", endISO)
    .order("created_at", { ascending: true })
    .limit(50_000);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const counts = new Map<string, number>();
  const cursor = new Date(start);
  cursor.setUTCHours(0, 0, 0, 0);
  const endDay = new Date(end);
  endDay.setUTCHours(0, 0, 0, 0);
  while (cursor <= endDay) {
    counts.set(dayKeyUtc(cursor), 0);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  for (const row of profiles ?? []) {
    const c = row.created_at as string;
    const key = c.slice(0, 10);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const data = [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  return NextResponse.json({ data });
}
