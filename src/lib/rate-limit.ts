const hits = new Map<string, { count: number; reset: number }>();

export function rateLimit(
  key: string,
  max: number,
  windowMs: number,
): { ok: true } | { ok: false; retryAfter: number } {
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || now > cur.reset) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return { ok: true };
  }
  if (cur.count >= max) {
    return { ok: false, retryAfter: Math.ceil((cur.reset - now) / 1000) };
  }
  cur.count += 1;
  return { ok: true };
}
