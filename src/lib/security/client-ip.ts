/**
 * Best-effort client IP for rate limiting behind proxies.
 * Prefer CF-Connecting-IP, then last hop in X-Forwarded-For (common when clients prepend),
 * then X-Real-IP.
 */
export function clientIpFromRequest(request: Request): string {
  const cf = request.headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf.split(",")[0]!.trim();

  const xff = request.headers.get("x-forwarded-for")?.trim();
  if (xff) {
    const parts = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length) {
      const last = parts[parts.length - 1]!;
      if (last && last !== "unknown") return last;
    }
  }

  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real.split(",")[0]!.trim();

  return "local";
}
