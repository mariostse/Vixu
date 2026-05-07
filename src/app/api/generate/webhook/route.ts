import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";

/**
 * Async image generation callback (fal.ai / Replicate / similar).
 * Set GENERATE_WEBHOOK_SECRET in env and pass it as `?secret=` on the webhook
 * URL you register with the provider, or as an Authorization header.
 */
function verifySharedSecret(request: Request): boolean {
  const secret = process.env.GENERATE_WEBHOOK_SECRET;
  if (!secret) return false;

  // Accept via Authorization header or ?secret= query param
  const fromHeader =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const fromQuery = new URL(request.url).searchParams.get("secret") ?? "";
  const provided = fromHeader || fromQuery;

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

  // TODO: handle async generation result
  return NextResponse.json({ received: true });
}
