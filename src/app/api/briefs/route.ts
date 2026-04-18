import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertProjectOwned } from "@/lib/db/project-access";
import { generateBriefsForAngle } from "@/lib/ai/llm";
import type { ProductJson } from "@/types/database";
import type { MarketingAngle } from "@/types/database";
import { rateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({
  projectId: z.string().uuid(),
  angleIds: z.array(z.string()).optional(),
});

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = rateLimit(`briefs:${ip}`, 20, 60_000);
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

  const access = await assertProjectOwned(
    supabase,
    parsed.data.projectId,
    user.id,
  );
  if (access.error || !access.project) {
    return NextResponse.json({ error: access.error }, { status: 403 });
  }

  const { data: project } = await supabase
    .from("projects")
    .select("brand_tone, angles_json")
    .eq("id", parsed.data.projectId)
    .single();

  const { data: snap } = await supabase
    .from("product_snapshots")
    .select("product_json")
    .eq("project_id", parsed.data.projectId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const productJson = snap?.product_json as ProductJson | null;
  if (!productJson) {
    return NextResponse.json(
      { error: "Missing product JSON — scrape and extract first" },
      { status: 400 },
    );
  }

  const angles = (project?.angles_json as MarketingAngle[] | null) ?? [];
  const selected = parsed.data.angleIds?.length
    ? angles.filter((a) => parsed.data.angleIds!.includes(a.id))
    : angles;

  if (selected.length === 0) {
    return NextResponse.json(
      { error: "No angles — generate angles first" },
      { status: 400 },
    );
  }

  const brandTone = project?.brand_tone ?? "clean";
  const inserted: string[] = [];

  for (const angle of selected.slice(0, 5)) {
    const { id, ...anglePayload } = angle;
    void id;
    const briefs = await generateBriefsForAngle(
      productJson,
      anglePayload,
      brandTone,
    );

    for (const b of briefs) {
      const { data: row, error } = await supabase
        .from("creative_briefs")
        .insert({
          project_id: parsed.data.projectId,
          format_type: b.format_type,
          aspect_ratio: b.aspect_ratio,
          concept_name: b.concept_name,
          composition: b.composition,
          background_style: b.background_style,
          product_treatment: b.product_treatment,
          headline: b.overlay_copy.headline,
          subheadline: b.overlay_copy.subhead ?? null,
          cta_label: b.CTA_chip,
          badge_text: b.badge,
          scene_description: b.scene_description,
          design_notes: b.design_notes,
          image_prompt: null,
        })
        .select("id")
        .single();

      if (!error && row) {
        inserted.push(row.id);
      }
    }
  }

  return NextResponse.json({ ok: true, briefIds: inserted });
}
