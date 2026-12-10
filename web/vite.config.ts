import path from "path";
import postcss from "postcss";
import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";

const backend = process.env.CASDOOR_BACKEND || "http://localhost:8000";

const proxyPaths = [
  "/api",
  "/swagger",
  "/files",
  "/.well-known/openid-configuration",
  "/scim",
  "/cas",
  "/m/",
];

export default defineConfig({
  plugins: [
    react(),
    {
      name: "user-table-cell-styles",
      enforce: "pre",
      transform(css, id) {
        if (!id.endsWith("/styles.css?user-table-cells")) {
          return;
        }
        // The two releases share avatar class names. Keep only the cell and tooltip
        // selectors from the newer sheet, along with their light and dark theme variables.
        const sheet = postcss.parse(css);
        sheet.walkRules((rule) => {
          const selectors = rule.selectors.filter((selector) =>
            selector.startsWith(":where(") || /^\.si-(employment|activity-time|department|cell-|level-column|job-level|hire-date|time-label|profile-tooltip)/.test(selector),
          );
          if (selectors.length) {
            rule.selectors = selectors;
          } else {
            rule.remove();
          }
        });
        return {code: sheet.toString(), map: null};
      },
    },
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 7001,
    proxy: Object.fromEntries(
      proxyPaths.map((p) => [p, {target: backend, changeOrigin: true}]),
    ),
  },
  build: {
    outDir: "build-temp",
    sourcemap: false,
    chunkSizeWarningLimit: 2000,
  },
  experimental: {
    // index.html keeps "/assets/..." (the server may rewrite it to a CDN), while the chunks and assets that js and css
    // load are resolved relative to the file loading them, so they come from the same place as the main bundle
    renderBuiltUrl(filename, {hostType}) {
      if (hostType === "js" || hostType === "css") {
        return {relative: true};
      }
      return {relative: false};
    },
  },
});
