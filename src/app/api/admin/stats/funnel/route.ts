import { NextResponse } from "next/server";
import {
  isAdminContext,
  requireAdmin,
} from "@/lib/admin/verify-admin";

export async function GET(request: Request) {
  const ctx = await requireAdmin();
  if (!isAdminContext(ctx)) return ctx;
  const { admin } = ctx;

  const { searchParams } = new URL(request.url);
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");

  if (!dateFrom || !dateTo) {
    return NextResponse.json(
      { error: "dateFrom and dateTo are required" },
      { status: 400 },
    );
  }

  try {
    const { data: analyticsEvents } = await admin
      .from("analytics_events")
      .select("event_name, anonymous_id, user_id, project_id, properties")
      .gte("created_at", dateFrom)
      .lte("created_at", dateTo)
      .limit(10000);

    const events = analyticsEvents ?? [];
    const countEvents = (...names: string[]) =>
      events.filter((event) => names.includes(event.event_name)).length;
    const uniqueActors = new Set(
      events
        .map((event) => {
          if (typeof event.anonymous_id === "string" && event.anonymous_id) {
            return `anon:${event.anonymous_id}`;
          }
          if (typeof event.user_id === "string" && event.user_id) {
            return `user:${event.user_id}`;
          }
          if (typeof event.project_id === "string" && event.project_id) {
            return `project:${event.project_id}`;
          }
          return null;
        })
        .filter((value): value is string => Boolean(value)),
    ).size;

    const { count: totalSessionsRaw } = await admin
      .from("sessions")
      .select("*", { count: "exact", head: true })
      .gte("first_seen_at", dateFrom)
      .lte("first_seen_at", dateTo);

    const totalSessions = Math.max(
      totalSessionsRaw || 0,
      countEvents("session_start"),
      uniqueActors,
    );

    const uniqueUsers = uniqueActors;

    const { count: projectsCreatedCount } = await admin
      .from("projects")
      .select("*", { count: "exact", head: true })
      .gte("created_at", dateFrom)
      .lte("created_at", dateTo);

    const { count: exportsCount } = await admin
      .from("export_sets")
      .select("*", { count: "exact", head: true })
      .gte("created_at", dateFrom)
      .lte("created_at", dateTo);

    const urlPastedCount = Math.max(
      countEvents("url_pasted"),
      projectsCreatedCount || 0,
    );

    const imagesViewedCount = Math.max(
      countEvents("images_viewed"),
      countEvents("generate_success"),
    );

    const imagesDownloadedCount =
      countEvents("image_downloaded") + (exportsCount || 0);

    const timeData = events.filter((event) => event.event_name === "time_on_page");

    const avgTimeSeconds =
      timeData && timeData.length > 0
        ? timeData.reduce(
            (sum, e) =>
              sum +
              (typeof e.properties === "object" &&
              e.properties &&
              "duration_seconds" in e.properties &&
              typeof e.properties.duration_seconds === "number"
                ? e.properties.duration_seconds
                : 0),
            0,
          ) / timeData.length
        : 0;

    const photoroomClicksCount = countEvents("photoroom_referral_clicked");

    // Retention: Return visits (7 & 30 day)
    const { data: returningUsers7d } = await admin.rpc("get_returning_users", {
      from_date: dateFrom,
      to_date: dateTo,
      days: 7,
    });

    const { data: returningUsers30d } = await admin.rpc("get_returning_users", {
      from_date: dateFrom,
      to_date: dateTo,
      days: 30,
    });

    // Calculate percentages
    const activationPasteRate =
      totalSessions && totalSessions > 0
        ? ((urlPastedCount || 0) / totalSessions) * 100
        : 0;

    const activationGeneratedRate =
      urlPastedCount && urlPastedCount > 0
        ? ((imagesViewedCount || 0) / urlPastedCount) * 100
        : 0;

    const engagementDownloadRate =
      imagesViewedCount && imagesViewedCount > 0
        ? ((imagesDownloadedCount || 0) / imagesViewedCount) * 100
        : 0;

    const conversionRate =
      imagesDownloadedCount && imagesDownloadedCount > 0
        ? ((photoroomClicksCount || 0) / imagesDownloadedCount) * 100
        : 0;

    return NextResponse.json({
      acquisition: {
        total_sessions: totalSessions || 0,
        unique_users: uniqueUsers,
      },
      activation: {
        url_pasted_count: urlPastedCount || 0,
        url_pasted_rate: activationPasteRate,
        images_generated_count: imagesViewedCount || 0,
        images_generated_rate: activationGeneratedRate,
      },
      engagement: {
        images_downloaded_count: imagesDownloadedCount || 0,
        download_rate: engagementDownloadRate,
        avg_time_on_page_seconds: Math.round(avgTimeSeconds),
      },
      conversion: {
        photoroom_clicks_count: photoroomClicksCount || 0,
        conversion_rate: conversionRate,
      },
      retention: {
        return_7d_count: returningUsers7d?.[0]?.count || 0,
        return_7d_rate:
          totalSessions && totalSessions > 0
            ? ((returningUsers7d?.[0]?.count || 0) / totalSessions) * 100
            : 0,
        return_30d_count: returningUsers30d?.[0]?.count || 0,
        return_30d_rate:
          totalSessions && totalSessions > 0
            ? ((returningUsers30d?.[0]?.count || 0) / totalSessions) * 100
            : 0,
      },
    });
  } catch (error) {
    console.error("Funnel API error:", error);
    return NextResponse.json(
      { error: "Failed to fetch funnel data" },
      { status: 500 },
    );
  }
}
