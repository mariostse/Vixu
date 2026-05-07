import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertProjectOwned } from "@/lib/db/project-access";
import { extractProductJson } from "@/lib/ai/llm";
import type { ScrapeResult } from "@/lib/scrape/types";
import { rateLimit } from "@/lib/rate-limit";
import { clientIpFromRequest } from "@/lib/security/client-ip";

const bodySchema = z.object({
  projectId: z.string().uuid(),
});

export async function POST(request: Request) {
  const ip = clientIpFromRequest(request);
  const rl = rateLimit(`extract:${ip}`, 30, 60_000);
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

  const { data: projectRow } = await supabase
    .from("projects")
    .select("source_url")
    .eq("id", parsed.data.projectId)
    .single();

  const { data: snap } = await supabase
    .from("product_snapshots")
    .select("id, extracted_text, raw_markdown, gallery_json, gallery_urls")
    .eq("project_id", parsed.data.projectId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!snap) {
    return NextResponse.json(
      { error: "No snapshot — run /api/scrape first" },
      { status: 400 },
    );
  }

  const text =
    (snap as { raw_markdown?: string }).raw_markdown ??
    snap.extracted_text ??
    "";
  if (!text) {
    return NextResponse.json({ error: "Nothing to extract" }, { status: 400 });
  }

  const gallery =
    (snap as { gallery_urls?: string[] }).gallery_urls ??
    (snap.gallery_json as string[] | null) ??
    [];

  const scrapeLike: ScrapeResult = {
    url: projectRow?.source_url ?? "",
    title: "",
    metaDescription: "",
    visibleText: text,
    rawMarkdown: text,
    imageUrls: Array.isArray(gallery) ? gallery : [],
    priceCandidates: [],
    bulletPoints: [],
    provider: "manual",
  };

  await supabase
    .from("projects")
    .update({ status: "extracting" })
    .eq("id", parsed.data.projectId);

  try {
    const productJson = await extractProductJson(scrapeLike);

    await supabase
      .from("product_snapshots")
      .update({
        product_json: productJson,
        extraction_status: "ok",
        extracted_at: new Date().toISOString(),
      })
      .eq("id", snap.id);

    await supabase
      .from("projects")
      .update({
        product_title: productJson.product_name,
        status: "ready",
      })
      .eq("id", parsed.data.projectId);

    return NextResponse.json({ ok: true, product: productJson });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Extraction failed";
    await supabase
      .from("projects")
      .update({ status: "failed" })
      .eq("id", parsed.data.projectId);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
