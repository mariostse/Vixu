"use server";

import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { brandKitSchema, type BrandKitInput } from "@/lib/validators/project";
import { revalidatePath } from "next/cache";

export async function getBrandKit() {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: ws } = await supabase
    .from("workspaces")
    .select("id")
    .eq("owner_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!ws) return null;

  const { data } = await supabase
    .from("brand_kits")
    .select("*")
    .eq("workspace_id", ws.id)
    .maybeSingle();

  return data;
}

export async function updateBrandKit(input: BrandKitInput) {
  const parsed = brandKitSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: { _form: ["Not signed in"] } };

  const { data: ws } = await supabase
    .from("workspaces")
    .select("id")
    .eq("owner_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!ws) return { error: { _form: ["No workspace"] } };

  const payload = {
    brand_name: parsed.data.brandName || null,
    primary_color: parsed.data.primaryColor || null,
    secondary_color: parsed.data.secondaryColor || null,
    font_heading: parsed.data.fontHeading || null,
    font_body: parsed.data.fontBody || null,
    logo_url: parsed.data.logoUrl || null,
    tone: parsed.data.tone,
    notes: parsed.data.notes || null,
  };

  const { error } = await supabase.from("brand_kits").upsert(
    {
      workspace_id: ws.id,
      ...payload,
    },
    { onConflict: "workspace_id" },
  );

  if (error) {
    return { error: { _form: [error.message] } };
  }

  revalidatePath("/settings/brand-kit");
  return { success: true };
}
