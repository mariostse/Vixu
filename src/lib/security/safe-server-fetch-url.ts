import "server-only";
import dns from "node:dns/promises";
import net from "node:net";

const BLOCKED_HOSTNAMES = new Set(
  [
    "localhost",
    "metadata.google.internal",
    "metadata.goog",
    "metadata",
  ].map((h) => h.toLowerCase()),
);

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(h)) return true;
  if (h === "127.0.0.1" || h === "::1") return true;
  if (h.endsWith(".localhost")) return true;
  if (h.endsWith(".local")) return true;
  return false;
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((x) => Number(x));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const n = ip.toLowerCase();
  if (n === "::1") return true;
  if (n.startsWith("fe80:")) return true;
  if (n.startsWith("fc") || n.startsWith("fd")) return true;
  if (n.startsWith("ff")) return true;
  if (n.startsWith("::ffff:")) {
    const tail = n.slice("::ffff:".length).split("%")[0]!;
    const ipv4 = tail.includes(":") ? tail.split(":").pop()! : tail;
    if (net.isIPv4(ipv4)) return isPrivateIpv4(ipv4);
  }
  return false;
}

function assertLiteralHostSafe(hostname: string): void {
  if (!hostname) throw new Error("Missing host");
  if (isBlockedHostname(hostname)) throw new Error("Host not allowed");

  if (net.isIPv4(hostname)) {
    if (isPrivateIpv4(hostname)) throw new Error("Private IPv4 not allowed");
    return;
  }
  if (net.isIPv6(hostname)) {
    if (isPrivateIpv6(hostname)) throw new Error("Private IPv6 not allowed");
    return;
  }
}

/**
 * Ensures a URL is safe for the app server to request (SSRF mitigation).
 * - http(s) only, no userinfo
 * - hostname not on a small blocklist (localhost, cloud metadata hosts, *.local)
 * - literal IPs must not be private/reserved
 * - hostnames are resolved; every resolved address must be public
 */
export async function assertUrlSafeForServerSideFetch(raw: string): Promise<void> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error("Invalid URL");
  }

  if (u.username || u.password) {
    throw new Error("URL must not contain credentials");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new Error("Only http(s) URLs are allowed");
  }

  const host = u.hostname;
  assertLiteralHostSafe(host);

  if (net.isIPv4(host) || net.isIPv6(host)) {
    return;
  }

  let records: { address: string; family: number }[];
  try {
    records = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error("DNS resolution failed");
  }
  if (!records.length) {
    throw new Error("No DNS results");
  }

  for (const r of records) {
    const addr = r.address;
    if (net.isIPv4(addr)) {
      if (isPrivateIpv4(addr)) throw new Error("Resolved to private IPv4");
    } else if (net.isIPv6(addr)) {
      if (isPrivateIpv6(addr)) throw new Error("Resolved to private IPv6");
    }
  }
}

const DEFAULT_MAX_REDIRECTS = 8;

/**
 * `fetch` with `redirect: "manual"` and SSRF checks on every hop.
 */
export async function fetchUrlWithSafeRedirects(
  initialUrl: string,
  init: Omit<RequestInit, "redirect"> & {
    maxRedirects?: number;
    /** Next.js fetch cache options (forwarded to `fetch`). */
    next?: { revalidate?: number };
  },
): Promise<Response> {
  await assertUrlSafeForServerSideFetch(initialUrl);
  const { maxRedirects = DEFAULT_MAX_REDIRECTS, next, ...rest } = init;

  let current = initialUrl;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const res = await fetch(current, { ...rest, next, redirect: "manual" });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new Error("Redirect without Location");
      const next = new URL(loc, current).href;
      await assertUrlSafeForServerSideFetch(next);
      current = next;
      continue;
    }
    return res;
  }
  throw new Error("Too many redirects");
}
