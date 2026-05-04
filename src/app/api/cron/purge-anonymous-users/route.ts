import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { isAnonymousUser } from "@/lib/auth/anonymous";
import { createServiceClient } from "@/lib/supabase/admin";

function lastActivityIso(u: User): string | null {
  const last = u.last_sign_in_at ?? u.created_at;
  return last ?? null;
}

/**
 * Deletes stale Supabase anonymous users (and cascaded app data) so orphaned
 * try sessions do not accumulate. Call from a scheduler with Authorization:
 * Bearer CRON_SECRET.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const authz = request.headers.get("authorization")?.trim();
  if (!secret || authz !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ttlHours = Number(process.env.ANONYMOUS_USER_TTL_HOURS ?? "168");
  if (!Number.isFinite(ttlHours) || ttlHours < 1) {
    return NextResponse.json({ error: "Invalid ANONYMOUS_USER_TTL_HOURS" }, { status: 500 });
  }

  const cutoffMs = Date.now() - ttlHours * 60 * 60 * 1000;

  let admin;
  try {
    admin = createServiceClient();
  } catch {
    return NextResponse.json({ error: "Service role not configured" }, { status: 500 });
  }

  let deleted = 0;
  let page = 1;
  const perPage = 100;

  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const users = data.users;
    for (const u of users) {
      if (!isAnonymousUser(u)) continue;
      const last = lastActivityIso(u);
      if (!last) continue;
      const t = new Date(last).getTime();
      if (Number.isNaN(t) || t > cutoffMs) continue;

      const { error: delErr } = await admin.auth.admin.deleteUser(u.id);
      if (!delErr) deleted += 1;
    }

    if (users.length < perPage) break;
    page += 1;
    if (page > 50) break;
  }

  return NextResponse.json({ ok: true, deleted, ttlHours });
}
