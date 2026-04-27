import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/auth/",
        "/dashboard",
        "/login",
        "/new",
        "/projects/",
        "/reset-password",
        "/signup",
        "/verify",
      ],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
