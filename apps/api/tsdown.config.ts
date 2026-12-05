import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    server: "src/server.ts",
    "provider-worker": "src/lib/provider-snapshot/worker.ts",
  },
  format: "esm",
  platform: "node",
  target: "node24",
  outDir: "dist",
  clean: true,
  dts: false,
  deps: {
    // The workspace's own packages are TypeScript source, so they are
    // compiled into the bundle. Everything from npm stays outside it and is
    // loaded from node_modules when the server starts.
    alwaysBundle: [/^@isp-map\//],
    // Anything else that ends up inside the bundle is a package this app
    // uses without listing it in package.json. Stop the build and say so.
    onlyBundle: [],
  },
});
