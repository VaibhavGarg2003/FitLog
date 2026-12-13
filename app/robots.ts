/**
 * robots.txt — search engines may index the public pages (home, legal,
 * login/signup) and nothing else. Shared plans (/s/…) also carry a noindex
 * tag of their own; the app and API are behind login anyway.
 */
import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/utils/site-url";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/privacy", "/terms", "/login", "/signup"],
      disallow: [
        "/api/",
        "/s/",
        "/admin",
        "/auth/",
        "/dashboard",
        "/workout",
        "/nutrition",
        "/progress",
        "/settings",
        "/chat",
        "/buddies",
        "/onboarding",
        "/reset-password",
      ],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
