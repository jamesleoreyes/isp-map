import type { MetadataRoute } from "next";
import { SITE } from "./_lib/site";

/**
 * What a phone needs to add the site to its home screen: its name, the
 * colors around it as it opens (theme.css's light background), and its
 * icons, drawn from apps/web/brand. The maskable one is for launchers that
 * cut icons to their own shape.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.name,
    short_name: SITE.name,
    description: SITE.description,
    start_url: "/",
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
