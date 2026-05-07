import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";

/**
 * Supabase Database Webhooks can include a custom Authorization header.
 * Set SUPABASE_WEBHOOK_SECRET in env and add it as the header value in the
 * Supabase dashboard (Database → Webhooks → HTTP Headers).
 */
function verifySharedSecret(request: Request): boolean {
  const secret = process.env.SUPABASE_WEBHOOK_SECRET;
  if (!secret) return false;

  const provided = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!provided) return false;

  try {
    return timingSafeEqual(Buffer.from(provided), Buffer.from(secret));
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!verifySharedSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // TODO: handle Supabase webhook event
  return NextResponse.json({ received: true });
}
