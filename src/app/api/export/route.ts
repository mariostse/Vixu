import { NextResponse } from "next/server";
import { z } from "zod";
import JSZip from "jszip";
import { createClient } from "@/lib/supabase/server";
import { assertProjectOwned } from "@/lib/db/project-access";
import { createServiceClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { logEvent } from "@/lib/analytics";
import { clientIpFromRequest } from "@/lib/security/client-ip";
import { fetchUrlWithSafeRedirects } from "@/lib/security/safe-server-fetch-url";

const bodySchema = z.object({
  projectId: z.string().uuid(),
  assetIds: z.array(z.string().uuid()).min(1),
});

export async function POST(request: Request) {
  const ip = clientIpFromRequest(request);
  const rl = rateLimit(`export:${ip}`, 15, 60_000);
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

  const { data: assets } = await supabase
    .from("assets")
    .select("id, file_url, generation_id")
    .in("id", parsed.data.assetIds);

  if (!assets?.length) {
    return NextResponse.json({ error: "No assets found" }, { status: 400 });
  }

  const genIds = [...new Set(assets.map((a) => a.generation_id))];
  const { data: gens } = await supabase
    .from("generations")
    .select("id, project_id")
    .in("id", genIds)
    .eq("project_id", parsed.data.projectId);

  const allowed = new Set((gens ?? []).map((g) => g.id));
  const rows = assets.filter((a) => allowed.has(a.generation_id));

  if (rows.length === 0) {
    return NextResponse.json({ error: "No assets found" }, { status: 400 });
  }

  const zip = new JSZip();
  const manifest = {
    projectId: parsed.data.projectId,
    exportedAt: new Date().toISOString(),
    assets: [] as { id: string; file: string }[],
  };

  for (const row of rows) {
    const url = row.file_url as string;
    let buf: Buffer;
    if (url.startsWith("data:")) {
      const b64 = url.split(",")[1] ?? "";
      buf = Buffer.from(b64, "base64");
    } else {
      let res: Response;
      try {
        res = await fetchUrlWithSafeRedirects(url, { cache: "no-store" });
      } catch {
        continue;
      }
      if (!res.ok) continue;
      buf = Buffer.from(await res.arrayBuffer());
    }
    const name = `${row.id}.png`;
    zip.file(name, buf);
    manifest.assets.push({ id: row.id, file: name });
  }

  zip.file("manifest.json", JSON.stringify(manifest, null, 2));

  const out = await zip.generateAsync({ type: "nodebuffer" });

  let zipUrl: string | null = null;
  try {
    const admin = createServiceClient();
    const path = `${user.id}/${parsed.data.projectId}/export-${Date.now()}.zip`;
    const { error: upErr } = await admin.storage
      .from("assets")
      .upload(path, out, {
        contentType: "application/zip",
        upsert: true,
      });
    if (!upErr) {
      const { data: pub } = admin.storage.from("assets").getPublicUrl(path);
      zipUrl = pub.publicUrl;
    }
  } catch {
    zipUrl = null;
  }

  await supabase.from("export_sets").insert({
    project_id: parsed.data.projectId,
    zip_url: zipUrl,
    manifest_json: manifest,
  });

  void logEvent(
    "export_zip",
    {
      projectId: parsed.data.projectId,
      assets: rows.length,
    },
    {
      userId: user.id,
      workspaceId: access.project.workspace_id,
      projectId: parsed.data.projectId,
    },
  );

  return new NextResponse(new Uint8Array(out), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="vixu-export.zip"`,
    },
  });
}
