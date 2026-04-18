import { NextResponse } from "next/server";

/** fal.ai / async image providers — verify signature in production. */
export async function POST(request: Request) {
  const body = await request.text();
  console.info("[generate/webhook]", body.slice(0, 500));
  return NextResponse.json({ received: true });
}
