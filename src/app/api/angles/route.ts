import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertProjectOwned } from "@/lib/db/project-access";
import { generateAngles } from "@/lib/ai/llm";
import type { MarketingAngle, ProductJson } from "@/types/database";
import { rateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({
  projectId: z.string().uuid(),
});

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = rateLimit(`angles:${ip}`, 30, 60_000);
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
      { error: "Run scrape & extract first" },
      { status: 400 },
    );
  }

  const angles: MarketingAngle[] = await generateAngles(productJson);

  await supabase
    .from("projects")
    .update({ angles_json: angles })
    .eq("id", parsed.data.projectId);

  return NextResponse.json({ angles });
}
