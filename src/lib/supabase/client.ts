import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parse, serialize } from "cookie";
import { isSupabaseConfigured, requireSupabaseEnv } from "@/lib/supabase/config";
import { sessionOnlySerializeOptions } from "@/lib/supabase/session-cookie-options";

function sessionScopedBrowserCookies() {
  return {
    getAll() {
      if (typeof document === "undefined") return [];
      return Object.entries(parse(document.cookie)).map(([name, value]) => ({
        name,
        value: value ?? "",
      }));
    },
    setAll(cookiesToSet: { name: string; value: string; options?: Parameters<typeof serialize>[2] }[]) {
      if (typeof document === "undefined") return;
      cookiesToSet.forEach(({ name, value, options }) => {
        document.cookie = serialize(name, value, sessionOnlySerializeOptions(options));
      });
    },
  };
}

/** Browser client; throws if URL/key missing (use in code paths that require Supabase). */
export function createClient(): SupabaseClient {
  const { url, anonKey } = requireSupabaseEnv();
  return createBrowserClient(url, anonKey, {
    cookies: sessionScopedBrowserCookies(),
  });
}

/** Same as createClient but returns null when env is missing (auth UI without crashing). */
export function tryCreateBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim();
  return createBrowserClient(url, anonKey, {
    cookies: sessionScopedBrowserCookies(),
  });
}
