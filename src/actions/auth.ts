"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAnonymousUser } from "@/lib/auth/anonymous";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const wasAnonymous = isAnonymousUser(user);
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect(wasAnonymous ? "/" : "/login");
}
