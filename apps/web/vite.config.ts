import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { publicPages } from "./prerender.ts";

const TEMPLATES = fileURLToPath(new URL("../../templates", import.meta.url));

/** Templates live outside this app's root, so Vite won't notice new ones unless told to watch them. */
function watchTemplates(): Plugin {
  return {
    name: "practice-lab:watch-templates",
    configureServer(server) {
      server.watcher.add(TEMPLATES);
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    watchTemplates(),
    // Set by scripts/build-prod.mjs from deploy.json.
    publicPages({ templatesDir: TEMPLATES, siteUrl: process.env.VITE_SITE_URL, analyticsToken: process.env.VITE_CF_ANALYTICS_TOKEN }),
  ],
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
    // The generation API (apps/server). Same-origin in the browser, like a hosting rewrite would be.
    proxy: { "/api": "http://127.0.0.1:8787" },
  },
  preview: { host: "localhost", port: 5173, strictPort: true },
});
