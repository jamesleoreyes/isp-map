import type { NextConfig } from "next";

// The workspace keeps one settings file, at its root. Next reads .env files
// from this folder only, so the root one is loaded here first; a variable
// already set in the environment wins over it.
try {
  process.loadEnvFile("../../.env");
} catch {
  // No .env: the variables come from the environment, as on Vercel.
}

// Once a browser has had the site over HTTPS, it asks for nothing else for
// two years. Vercel serves every address it hosts over HTTPS, the custom
// one included. Other subdomains and the preload list are left to decide
// for themselves. Never from the dev server: on localhost it would hold
// every other local server to HTTPS too.
const HSTS =
  process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000" }]
    : [];

const nextConfig: NextConfig = {
  // A phone on the same Wi-Fi reaches the dev server by the computer's
  // Bonjour name, which ends in .local; Next serves its dev files to
  // localhost alone unless told otherwise. Development only.
  allowedDevOrigins: ["*.local"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        // Every page: no type guessing, no embedding in other sites' frames,
        // and only the site's address sent to other sites as the referrer.
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          ...HSTS,
        ],
      },
      {
        // The service worker: read as JavaScript, never cached, so a check
        // for a new one always reaches the server, and held by its own CSP
        // to the site's address, so it can fetch nothing from another.
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self'",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
