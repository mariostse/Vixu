import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertProjectOwned } from "@/lib/db/project-access";
import { createServiceClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { clientIpFromRequest } from "@/lib/security/client-ip";
import type { PhotoroomEvent } from "@/lib/photoroom/types";

const ALLOWED_EVENTS: ReadonlySet<PhotoroomEvent> = new Set([
  "photoroom_panel_viewed",
  "photoroom_referral_clicked",
  "photoroom_paste_back_used",
  "photoroom_upsell_viewed",
  "photoroom_upsell_clicked",
  "photoroom_upsell_dismissed",
]);

const bodySchema = z.object({
  name: z.string(),
  properties: z.record(z.string(), z.unknown()).optional(),
  context: z
    .object({
      projectId: z.string().optional(),
      workspaceId: z.string().optional(),
    })
    .optional(),
});

const uuid = z.string().uuid();

function claimedProjectId(body: z.infer<typeof bodySchema>): string | null {
  const c = body.context?.projectId;
  if (typeof c === "string" && uuid.safeParse(c).success) return c;
  const p = body.properties?.project_id;
  if (typeof p === "string" && uuid.safeParse(p).success) return p;
  return null;
}

export async function POST(request: Request) {
  const ip = clientIpFromRequest(request);
  const rl = rateLimit(`analytics_event:${ip}`, 120, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many requests", retryAfter: rl.retryAfter },
      { status: 429 },
    );
  }

  let body: z.infer<typeof bodySchema>;
  try {
    const json: unknown = await request.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    body = parsed.data;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const name = body.name.trim();
  if (!name) {
    return NextResponse.json({ ok: true });
  }
  if (!ALLOWED_EVENTS.has(name as PhotoroomEvent)) {
    return NextResponse.json({ error: "Event not allowed" }, { status: 400 });
  }

  const properties =
    body.properties && typeof body.properties === "object" ? { ...body.properties } : {};

  const projectClaim = claimedProjectId(body);

  let userId: string | null = null;
  let insertProjectId: string | null = null;
  let insertWorkspaceId: string | null = null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  userId = user?.id ?? null;

  if (projectClaim) {
    if (!user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
    const access = await assertProjectOwned(supabase, projectClaim, user.id);
    if (access.error || !access.project) {
      return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }
    insertProjectId = projectClaim;
    insertWorkspaceId = access.project.workspace_id;
  }

  try {
    const admin = createServiceClient();
    await admin.from("analytics_events").insert({
      event_name: name,
      user_id: userId,
      workspace_id: insertWorkspaceId,
      project_id: insertProjectId,
      properties,
    });
  } catch {
    /* analytics should never block UX */
  }

  return NextResponse.json({ ok: true });
}
