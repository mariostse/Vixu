import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertProjectOwned } from "@/lib/db/project-access";
import { generateBriefsForAngle, imagePromptFromBrief } from "@/lib/ai/llm";
import type { ProductJson } from "@/types/database";
import type { MarketingAngle } from "@/types/database";
import { renderCompositePng } from "@/lib/export/composite";
import { createServiceClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { logEvent } from "@/lib/analytics";

const bodySchema = z.object({
  projectId: z.string().uuid(),
  angleIds: z.array(z.string()).min(1).max(5),
  templateId: z.enum(["clean", "bold", "luxury"]).default("clean"),
});

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = rateLimit(`generate:${ip}`, 10, 60_000);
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

  const angles = (project?.angles_json as MarketingAngle[] | null) ?? [];
  const selected = angles.filter((a) => parsed.data.angleIds.includes(a.id));
  if (selected.length === 0) {
    return NextResponse.json(
      { error: "No matching angles. Generate angles first." },
      { status: 400 },
    );
  }

  const { data: snap } = await supabase
    .from("product_snapshots")
    .select("product_json, hero_image_url")
    .eq("project_id", parsed.data.projectId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const productJson = snap?.product_json as ProductJson | null;
  if (!productJson) {
    return NextResponse.json(
      { error: "Missing product data" },
      { status: 400 },
    );
  }

  const heroUrl =
    snap?.hero_image_url ?? productJson.image_urls[0] ?? null;
  const brandTone = project?.brand_tone ?? "clean";

  await supabase
    .from("projects")
    .update({ status: "generating", selected_angle_ids: parsed.data.angleIds })
    .eq("id", parsed.data.projectId);

  let admin: ReturnType<typeof createServiceClient> | null = null;
  try {
    admin = createServiceClient();
  } catch {
    admin = null;
  }

  const created: { generationId: string; assetId: string; fileUrl: string }[] =
    [];

  try {
    for (const angle of selected.slice(0, 3)) {
      const { id, ...anglePayload } = angle;
      void id;
      const briefs = await generateBriefsForAngle(
        productJson,
        anglePayload,
        brandTone,
      );

      for (const brief of briefs) {
        const prompt =
          (await imagePromptFromBrief({
            concept_name: brief.concept_name,
            scene_description: brief.scene_description,
            composition: brief.composition,
            background_style: brief.background_style,
            product_treatment: brief.product_treatment,
            overlay_copy: brief.overlay_copy,
          })) ?? "";

        const { data: gen, error: genErr } = await supabase
          .from("generations")
          .insert({
            project_id: parsed.data.projectId,
            type: brief.format_type,
            platform: "instagram",
            aspect_ratio: brief.aspect_ratio,
            concept_name: brief.concept_name,
            prompt_json: { brief, imagePrompt: prompt },
            status: "processing",
            angle_name: angle.name,
            studio_json: {
              headline: brief.overlay_copy.headline,
              subheadline: brief.overlay_copy.subhead ?? "",
              cta: brief.CTA_chip,
              badge: brief.badge,
              templateId: parsed.data.templateId,
            },
          })
          .select("id")
          .single();

        if (genErr || !gen) {
          throw new Error(genErr?.message ?? "generation insert failed");
        }

        const png = await renderCompositePng({
          heroUrl,
          brief,
          templateId: parsed.data.templateId,
        });

        let fileUrl = "";
        const path = `${user.id}/${parsed.data.projectId}/${gen.id}.png`;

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

        const { data: asset, error: assetErr } = await supabase
          .from("assets")
          .insert({
            generation_id: gen.id,
            kind: "image",
            file_url: fileUrl,
            width: widthForRatio(brief.aspect_ratio),
            height: heightForRatio(brief.aspect_ratio),
            metadata_json: { templateId: parsed.data.templateId },
          })
          .select("id")
          .single();

        if (assetErr || !asset) {
          throw new Error(assetErr?.message ?? "asset insert failed");
        }

        await supabase
          .from("generations")
          .update({ status: "completed" })
          .eq("id", gen.id);

        created.push({
          generationId: gen.id,
          assetId: asset.id,
          fileUrl,
        });
      }
    }

    await supabase
      .from("projects")
      .update({ status: "completed" })
      .eq("id", parsed.data.projectId);

    logEvent("generate_success", {
      projectId: parsed.data.projectId,
      count: created.length,
    });
    return NextResponse.json({ ok: true, created });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Generation failed";
    await supabase
      .from("projects")
      .update({ status: "failed" })
      .eq("id", parsed.data.projectId);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function widthForRatio(r: string): number {
  if (r === "16:9") return 1920;
  return 1080;
}

function heightForRatio(r: string): number {
  if (r === "4:5") return 1350;
  if (r === "9:16") return 1920;
  if (r === "16:9") return 1080;
  return 1080;
}
