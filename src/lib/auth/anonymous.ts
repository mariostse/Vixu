import type { User } from "@supabase/supabase-js";

/** Detect Supabase anonymous users (no email identity yet). */
export function isAnonymousUser(user: User | null): boolean {
  if (!user) return false;
  if ("is_anonymous" in user && (user as { is_anonymous?: boolean }).is_anonymous === true) {
    return true;
  }
  return user.identities?.some((i) => i.provider === "anonymous") ?? false;
}
