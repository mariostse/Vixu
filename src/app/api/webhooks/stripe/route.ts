import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";

/**
 * Stripe sends a `Stripe-Signature` header containing a timestamp and one or
 * more HMAC-SHA256 signatures.  We reconstruct the signed payload and compare
 * before trusting the body (OWASP A05 / A08).
 *
 * Env: STRIPE_WEBHOOK_SECRET — the "whsec_…" signing secret from the Stripe
 * dashboard (Webhooks → endpoint → Signing secret).
 */
function verifyStripeSignature(
  rawBody: string,
  sigHeader: string,
  secret: string,
  toleranceSecs = 300,
): boolean {
  // Header format: t=<timestamp>,v1=<sig1>,v1=<sig2>,...
  const parts = Object.fromEntries(
    sigHeader.split(",").map((p) => {
      const idx = p.indexOf("=");
      return [p.slice(0, idx), p.slice(idx + 1)];
    }),
  );

  const timestamp = parseInt(parts["t"] ?? "0", 10);
  if (!timestamp) return false;

  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > toleranceSecs) return false;

  const signed = `${timestamp}.${rawBody}`;
  const expected = createHmac("sha256", secret).update(signed).digest("hex");

  const signatures = sigHeader
    .split(",")
    .filter((p) => p.startsWith("v1="))
    .map((p) => p.slice(3));

  return signatures.some((sig) => {
    try {
      return timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"));
    } catch {
      return false;
    }
  });
}

export async function POST(request: Request) {
  const sig = request.headers.get("stripe-signature");
  if (!sig) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    // Webhook secret not configured — reject rather than silently trust
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }

  const rawBody = await request.text();

  if (!verifyStripeSignature(rawBody, sig, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  // TODO: parse event and handle fulfilment logic
  return NextResponse.json({ received: true });
}
