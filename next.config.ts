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
