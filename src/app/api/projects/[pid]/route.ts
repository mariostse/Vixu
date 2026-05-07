import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getProject } from "@/actions/projects";
import { sanitiseError } from "@/lib/security/sanitise-error";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ pid: string }> },
) {
  const { pid } = await params;
  const project = await getProject(pid);
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ project });
}

const PROJECT_STATUSES = ["pending", "scraping", "ready", "failed"] as const;

const patchSchema = z.object({
  product_title: z.string().max(500).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ pid: string }> },
) {
  const { pid } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const project = await getProject(pid);
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const json = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { error } = await supabase
    .from("projects")
    .update(parsed.data)
    .eq("id", pid);

  if (error) {
    return NextResponse.json({ error: sanitiseError(error) }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ pid: string }> },
) {
  const { pid } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const project = await getProject(pid);
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { error } = await supabase.from("projects").delete().eq("id", pid);
  if (error) {
    return NextResponse.json({ error: sanitiseError(error) }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
