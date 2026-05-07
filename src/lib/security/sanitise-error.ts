/**
 * Returns a safe, user-facing error message.
 *
 * Internal errors (DB messages, stack traces, third-party API strings) must
 * not be forwarded to the client — they can disclose schema, hostnames, keys,
 * or implementation details (OWASP A03 / A05).
 *
 * Pass-through a small allowlist of application-defined messages that are
 * explicitly intended for the client.
 */

const CLIENT_SAFE_PREFIXES = [
  "This page blocked automated access",
  "That URL is not allowed",
  "Missing URL",
  "Invalid JSON",
  "Too many requests",
  "Unauthorized",
  "Forbidden",
  "Not found",
  "Event not allowed",
  "Webhook not configured",
  "Invalid signature",
];

export function sanitiseError(err: unknown, fallback = "An unexpected error occurred"): string {
  const msg = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  if (CLIENT_SAFE_PREFIXES.some((p) => msg.startsWith(p))) return msg;
  return fallback;
}
