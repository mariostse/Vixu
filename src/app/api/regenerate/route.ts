import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertProjectOwned } from "@/lib/db/project-access";
import type { CreativeBrief } from "@/types/database";
import type { StudioState } from "@/types/database";
import { renderCompositePng } from "@/lib/export/composite";
import { createServiceClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({
  generationId: z.string().uuid(),
});

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = rateLimit(`regen:${ip}`, 30, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests", retryAfter: rl.retryAfter },
      { status: 429 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: gen } = await supabase
    .from("generations")
    .select("id, project_id, prompt_json, studio_json")
    .eq("id", parsed.data.generationId)
    .maybeSingle();

  if (!gen) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const access = await assertProjectOwned(supabase, gen.project_id, user.id);
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: 403 });
  }

  const { data: assetRow } = await supabase
    .from("assets")
    .select("id")
    .eq("generation_id", gen.id)
    .limit(1)
    .maybeSingle();

  const promptJson = gen.prompt_json as { brief?: CreativeBrief } | null;
  const brief = promptJson?.brief;
  if (!brief) {
    return NextResponse.json({ error: "Missing brief" }, { status: 400 });
  }

  const studio = gen.studio_json as StudioState | null;
  const merged: CreativeBrief = {
    ...brief,
    overlay_copy: {
      headline: studio?.headline ?? brief.overlay_copy.headline,
      subhead: studio?.subheadline ?? brief.overlay_copy.subhead,
    },
    CTA_chip: studio?.cta ?? brief.CTA_chip,
    badge: studio?.badge ?? brief.badge,
  };

  const { data: snap } = await supabase
    .from("product_snapshots")
    .select("hero_image_url")
    .eq("project_id", gen.project_id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const png = await renderCompositePng({
    heroUrl: snap?.hero_image_url ?? null,
    brief: merged,
    templateId: studio?.templateId ?? "clean",
  });

  let fileUrl = "";
  const assetId = assetRow?.id ?? null;

  let admin: ReturnType<typeof createServiceClient> | null = null;
  try {
    admin = createServiceClient();
  } catch {
    admin = null;
  }

  const path = `${user.id}/${gen.project_id}/${gen.id}.png`;
  if (admin) {
    const { error: upErr } = await admin.storage
      .from("assets")
      .upload(path, png, {
        contentType: "image/png",
        upsert: true,
      });
    if (!upErr) {
      const { data: pub } = admin.storage.from("assets").getPublicUrl(path);
      fileUrl = pub.publicUrl;
    }
  }
  if (!fileUrl) {
    fileUrl = `data:image/png;base64,${png.toString("base64")}`;
  }

  if (assetId) {
    await supabase.from("assets").update({ file_url: fileUrl }).eq("id", assetId);
  }

  return NextResponse.json({ ok: true, fileUrl });
}
