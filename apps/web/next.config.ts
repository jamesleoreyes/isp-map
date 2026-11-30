import type { NextConfig } from "next";

// The workspace keeps one settings file, at its root. Next reads .env files
// from this folder only, so the root one is loaded here first; a variable
// already set in the environment wins over it.
try {
  process.loadEnvFile("../../.env");
} catch {
  // No .env: the variables come from the environment, as on Vercel.
}

const nextConfig: NextConfig = {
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
        ],
      },
    ];
  },
};

export default nextConfig;
