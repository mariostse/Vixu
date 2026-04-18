import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createProject } from "@/actions/projects";
import { newProjectSchema } from "@/lib/validators/project";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: ws } = await supabase
    .from("workspaces")
    .select("id")
    .eq("owner_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!ws) {
    return NextResponse.json({ projects: [] });
  }

  const { data } = await supabase
    .from("projects")
    .select("id, source_url, product_title, status, created_at")
    .eq("workspace_id", ws.id)
    .order("created_at", { ascending: false });

  return NextResponse.json({ projects: data ?? [] });
}

const postSchema = newProjectSchema;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = postSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const res = await createProject(parsed.data);
  if ("error" in res && res.error) {
    return NextResponse.json({ error: res.error }, { status: 400 });
  }
  return NextResponse.json(res);
}
