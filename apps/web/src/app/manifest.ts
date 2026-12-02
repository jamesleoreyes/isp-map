import type { MetadataRoute } from "next";
import { SITE } from "./_lib/site";

/**
 * What a phone or a computer needs to install the site as an app: its
 * name, the colors around it as it opens (theme.css's light background),
 * and its icons, drawn from apps/web/brand. The maskable one is for
 * launchers that cut icons to their own shape. The id is what browsers
 * know the app by, so it never changes, even if start_url does; the scope
 * keeps every page of the site inside the app.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE.name,
    short_name: SITE.name,
    description: SITE.description,
    lang: "en-US",
    dir: "ltr",
    categories: ["utilities"],
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
