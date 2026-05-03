import { NextResponse } from "next/server";
import {
  isAdminContext,
  parseAdminPeriod,
  requireAdmin,
} from "@/lib/admin/verify-admin";

export const dynamic = "force-dynamic";

type TouchAgg = { views: number; clicks: number };

function pct(num: number, den: number): number {
  if (den <= 0) return 0;
  return Math.round((num / den) * 1000) / 10;
}

export async function GET(request: Request) {
  const ctx = await requireAdmin();
  if (!isAdminContext(ctx)) return ctx;
  const { admin } = ctx;

  const url = new URL(request.url);
  const { startISO, endISO } = parseAdminPeriod(url.searchParams);

  const countInRange = async (eventName: string) => {
    const { count, error } = await admin
      .from("analytics_events")
      .select("*", { count: "exact", head: true })
      .eq("event_name", eventName)
      .gte("created_at", startISO)
      .lte("created_at", endISO);
    if (error) throw new Error(error.message);
    return count ?? 0;
  };

  let panel_views = 0;
  let referral_clicks = 0;
  let paste_backs = 0;
  let upsell_views = 0;
  let upsell_dismissals = 0;

  try {
    [
      panel_views,
      referral_clicks,
      paste_backs,
      upsell_views,
      upsell_dismissals,
    ] = await Promise.all([
      countInRange("photoroom_panel_viewed"),
      countInRange("photoroom_referral_clicked"),
      countInRange("photoroom_paste_back_used"),
      countInRange("photoroom_upsell_viewed"),
      countInRange("photoroom_upsell_dismissed"),
    ]);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Query failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  const { data: upsellClickRows, error: upErr } = await admin
    .from("analytics_events")
    .select("properties")
    .eq("event_name", "photoroom_upsell_clicked")
    .gte("created_at", startISO)
    .lte("created_at", endISO)
    .order("created_at", { ascending: true })
    .limit(10_000);

  if (upErr) {
    return NextResponse.json({ error: upErr.message }, { status: 500 });
  }

  let upsell_try_free = 0;
  let upsell_api_link = 0;
  for (const row of upsellClickRows ?? []) {
    const c = (row.properties as { content?: string } | null)?.content;
    if (c === "try-free") upsell_try_free += 1;
    else if (c === "api-link") upsell_api_link += 1;
  }

  const upsell_clicks = upsell_try_free + upsell_api_link;
  const click_through_rate = pct(referral_clicks, panel_views);
  const upsell_ctr = pct(upsell_clicks, upsell_views);

  const { data: touchRows, error: touchErr } = await admin
    .from("analytics_events")
    .select("event_name, properties, created_at")
    .in("event_name", ["photoroom_panel_viewed", "photoroom_referral_clicked"])
    .gte("created_at", startISO)
    .lte("created_at", endISO)
    .limit(10000);

  if (touchErr) {
    return NextResponse.json({ error: touchErr.message }, { status: 500 });
  }

  const byTouch = new Map<string, TouchAgg>();
  const daily = new Map<string, { views: number; clicks: number }>();

  const touchKey = (props: unknown): string => {
    const t = (props as { touchpoint?: string } | null)?.touchpoint;
    return typeof t === "string" && t.length > 0 ? t : "unknown";
  };

  const dayKey = (iso: string) => iso.slice(0, 10);

  for (const row of touchRows ?? []) {
    const name = row.event_name as string;
    const tp = touchKey(row.properties);
    if (!byTouch.has(tp)) byTouch.set(tp, { views: 0, clicks: 0 });
    const agg = byTouch.get(tp)!;
    if (name === "photoroom_panel_viewed") agg.views += 1;
    if (name === "photoroom_referral_clicked") agg.clicks += 1;

    const dk = dayKey(row.created_at as string);
    if (!daily.has(dk)) daily.set(dk, { views: 0, clicks: 0 });
    const d = daily.get(dk)!;
    if (name === "photoroom_panel_viewed") d.views += 1;
    if (name === "photoroom_referral_clicked") d.clicks += 1;
  }

  const by_touchpoint = [...byTouch.entries()]
    .map(([touchpoint, { views, clicks }]) => ({
      touchpoint,
      views,
      clicks,
      ctr: pct(clicks, views),
    }))
    .sort((a, b) => b.clicks - a.clicks);

  const daily_chart = [...daily.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, { views, clicks }]) => ({ date, views, clicks }));

  return NextResponse.json({
    panel_views,
    referral_clicks,
    click_through_rate,
    paste_backs,
    upsell_views,
    upsell_clicks,
    upsell_clicks_try_free: upsell_try_free,
    upsell_clicks_api_link: upsell_api_link,
    upsell_dismissals,
    upsell_ctr,
    by_touchpoint,
    daily_chart,
  });
}
