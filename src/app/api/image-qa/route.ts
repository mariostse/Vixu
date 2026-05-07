import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { scoreImageFromBuffer } from "@/lib/media/image-qa";
import type { ImageQAResult } from "@/lib/media/types";
import { rateLimit } from "@/lib/rate-limit";
import { clientIpFromRequest } from "@/lib/security/client-ip";
import { fetchUrlWithSafeRedirects } from "@/lib/security/safe-server-fetch-url";

const bodySchema = z.object({
  url: z
    .string()
    .trim()
    .min(8)
    .refine(
      (u) => u.startsWith("https://") || u.startsWith("http://"),
      "Must be http(s) URL",
    ),
});

const MAX_BYTES = 6 * 1024 * 1024;
const FETCH_MS = 18_000;

function safeResult(): ImageQAResult {
  return {
    score: 70,
    issues: [],
    recommendation: "use_as_is",
    error: true,
  };
}

export async function POST(request: Request) {
  const ip = clientIpFromRequest(request);
  const rl = rateLimit(`image-qa:${ip}`, 24, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests", retryAfter: rl.retryAfter },
      { status: 429 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json(safeResult());
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(safeResult());
  }

  const url = parsed.data.url;

  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), FETCH_MS);
    const res = await fetchUrlWithSafeRedirects(url, {
      signal: ac.signal,
      headers: {
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        "User-Agent":
          "Mozilla/5.0 (compatible; VixuImageQA/1.0; +https://vixu.app)",
      },
      cache: "no-store",
    });
    clearTimeout(t);
    if (!res.ok) {
      return NextResponse.json(safeResult());
    }
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_BYTES) {
      return NextResponse.json(safeResult());
    }
    const ab = await res.arrayBuffer();
    if (ab.byteLength > MAX_BYTES || ab.byteLength < 256) {
      return NextResponse.json(safeResult());
    }
    const buf = Buffer.from(ab);
    const result = await scoreImageFromBuffer(buf);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(safeResult());
  }
}
