import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, requireSupabaseEnv } from "@/lib/supabase/config";

/** Browser client; throws if URL/key missing (use in code paths that require Supabase). */
export function createClient(): SupabaseClient {
  const { url, anonKey } = requireSupabaseEnv();
  return createBrowserClient(url, anonKey);
}

/** Same as createClient but returns null when env is missing (auth UI without crashing). */
export function tryCreateBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim();
  return createBrowserClient(url, anonKey);
}
