import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getProject } from "@/actions/projects";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ genId: string }> },
) {
  const { genId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: gen } = await supabase
    .from("generations")
    .select(
      "id, project_id, status, provider, model, prompt_sent, error_message, created_at",
    )
    .eq("id", genId)
    .maybeSingle();

  if (!gen) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const project = await getProject(gen.project_id);
  if (!project) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: assets } = await supabase
    .from("assets")
    .select("id, file_url, width, height, kind, aspect_ratio")
    .eq("generation_id", genId);

  return NextResponse.json({ generation: gen, assets: assets ?? [] });
}
