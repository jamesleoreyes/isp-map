import type { MetadataRoute } from "next";
import { INDEXED, SITE } from "./_lib/site";

/** Search engines may crawl the production site, and are shown its sitemap; previews and dev turn them away. */
export default function robots(): MetadataRoute.Robots {
  if (!INDEXED) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
