export const SITE_NAME = "Vixu";

export const SITE_DESCRIPTION =
  "Paste a product URL and create export-ready ad creatives, social posts, and marketplace visuals with structured copy and consistent brand styling.";

export const SITE_TAGLINE = "Product URL to Marketing Visuals";

export type PublicRoute = {
  path: string;
  lastModified?: Date;
  changeFrequency:
    | "always"
    | "hourly"
    | "daily"
    | "weekly"
    | "monthly"
    | "yearly"
    | "never";
  priority: number;
};

export const PUBLIC_ROUTES: PublicRoute[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/pricing", changeFrequency: "monthly", priority: 0.7 },
  { path: "/docs", changeFrequency: "weekly", priority: 0.7 },
  { path: "/docs/getting-started", changeFrequency: "monthly", priority: 0.6 },
  { path: "/docs/pipeline", changeFrequency: "monthly", priority: 0.6 },
  { path: "/changelog", changeFrequency: "monthly", priority: 0.4 },
];

function withProtocol(value: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value}`;
}

export function getSiteUrl(): URL {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.VERCEL_PROJECT_PRODUCTION_URL ??
    process.env.VERCEL_URL ??
    "http://localhost:3000";

  try {
    return new URL(withProtocol(raw).replace(/\/+$/, ""));
  } catch {
    return new URL("http://localhost:3000");
  }
}

export function absoluteUrl(path = "/"): string {
  return new URL(path, getSiteUrl()).toString();
}
