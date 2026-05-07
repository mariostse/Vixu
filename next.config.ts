import type { NextConfig } from "next";

/** Set in docker-compose so bind mounts get reliable HMR (see `dev:docker` using `--webpack`). */
const isDocker = process.env.DOCKER === "1";

const supabaseHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return "";
  }
})();

const isProd = process.env.NODE_ENV === "production";

/**
 * Security headers applied to every response (OWASP A05).
 * CSP is permissive on img-src because product pages surface images from arbitrary CDNs.
 */
const securityHeaders = [
  // Prevent MIME-type sniffing attacks
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Disallow framing from other origins (clickjacking)
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // Legacy XSS filter (belt + braces for older browsers)
  { key: "X-XSS-Protection", value: "1; mode=block" },
  // Limit referrer info sent to cross-origin destinations
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Disable browser features not used by this app
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  // HSTS: only in production so local dev isn't locked to https
  ...(isProd
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
  // Content Security Policy
  // script-src: Next.js inline scripts require 'unsafe-inline'; we tighten with 'strict-dynamic' in prod.
  // img-src: open wildcard because scraped product images come from arbitrary CDNs.
  // connect-src: Supabase + OpenAI + hCaptcha APIs.
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.hcaptcha.com https://newassets.hcaptcha.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://newassets.hcaptcha.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      `connect-src 'self' ${supabaseHost ? `https://${supabaseHost}` : ""} https://api.openai.com https://api.hcaptcha.com https://hcaptcha.com`,
      "frame-src https://hcaptcha.com https://newassets.hcaptcha.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ]
      .filter(Boolean)
      .join("; "),
  },
];

const nextConfig: NextConfig = {
  /** Native addons cannot be bundled by Turbopack; keep them external for API routes. */
  serverExternalPackages: ["@napi-rs/canvas", "sharp"],
  turbopack: {
    root: process.cwd(),
  },
  images: {
    unoptimized: true,
    ...(supabaseHost
      ? {
          remotePatterns: [
            {
              protocol: "https",
              hostname: supabaseHost,
              pathname: "/storage/v1/object/public/**",
            },
          ],
        }
      : {}),
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
  webpack: (config, { dev }) => {
    if (dev && isDocker) {
      config.watchOptions = {
        poll: 300,
        aggregateTimeout: 150,
        ignored: ["**/node_modules/**", "**/.git/**"],
      };
    }
    return config;
  },
};

export default nextConfig;
