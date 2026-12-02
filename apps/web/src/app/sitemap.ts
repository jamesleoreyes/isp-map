import type { MetadataRoute } from "next";
import { SITE } from "./_lib/site";

/** The site's two pages: the map, and how it works. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE.url }, { url: `${SITE.url}/about` }];
}
