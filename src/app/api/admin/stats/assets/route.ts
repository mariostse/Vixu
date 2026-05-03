import { NextResponse } from "next/server";
import { isAdminContext, parseAdminPeriod, requireAdmin } from "@/lib/admin/verify-admin";

export const dynamic = "force-dynamic";

type StudioJson = { templateId?: string } | null;

function templateFromRow(row: {
  metadata_json?: unknown;
  generations?: { studio_json?: unknown } | null;
}): string {
  const meta = row.metadata_json as { templateId?: string } | null;
  if (meta?.templateId) return meta.templateId;
  const sj = row.generations?.studio_json as StudioJson;
  if (sj?.templateId) return sj.templateId;
  return "unknown";
}

export async function GET(request: Request) {
  const ctx = await requireAdmin();
  if (!isAdminContext(ctx)) return ctx;
  const { admin } = ctx;

  const url = new URL(request.url);
  const { startISO, endISO } = parseAdminPeriod(url.searchParams);

  const { data: rows, error } = await admin
    .from("assets")
    .select(
      "aspect_ratio, metadata_json, created_at, generations(aspect_ratio, type, platform, studio_json)",
    )
    .gte("created_at", startISO)
    .lte("created_at", endISO)
    .limit(8000);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const by_template = new Map<string, number>();
  const by_aspect_ratio = new Map<string, number>();
  const by_format_type = new Map<string, number>();
  const by_platform = new Map<string, number>();

  const bump = (m: Map<string, number>, k: string) => {
    m.set(k, (m.get(k) ?? 0) + 1);
  };

  for (const row of rows ?? []) {
    const g = row.generations as {
      aspect_ratio?: string;
      type?: string;
      platform?: string | null;
    } | null;

    const ar =
      (row.aspect_ratio as string | null) ??
      g?.aspect_ratio ??
      "unknown";
    const fmt = (g?.type as string | null) ?? "unknown";
    const plat = (g?.platform as string | null) ?? "unknown";
    const tpl = templateFromRow(
      row as {
        metadata_json?: unknown;
        generations?: { studio_json?: unknown } | null;
      },
    );

    bump(by_template, tpl);
    bump(by_aspect_ratio, ar);
    bump(by_format_type, fmt);
    bump(by_platform, plat);
  }

  return NextResponse.json({
    by_template: [...by_template.entries()].map(([template, count]) => ({
      template,
      count: count ?? 0,
    })),
    by_aspect_ratio: [...by_aspect_ratio.entries()].map(
      ([aspect_ratio, count]) => ({ aspect_ratio, count: count ?? 0 }),
    ),
    by_format_type: [...by_format_type.entries()].map(
      ([format_type, count]) => ({ format_type, count: count ?? 0 }),
    ),
    by_platform: [...by_platform.entries()].map(([platform, count]) => ({
      platform,
      count: count ?? 0,
    })),
  });
}
