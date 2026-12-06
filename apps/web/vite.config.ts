import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { publicPages } from "./prerender.ts";
import { templateManifests } from "./template-manifests.ts";
import { changelog } from "./changelog-plugin.ts";
import { templateAdded } from "./template-added-plugin.ts";

const TEMPLATES = fileURLToPath(new URL("../../templates", import.meta.url));
const BENCH_RESULTS = fileURLToPath(new URL("../../bench/results", import.meta.url));

/** Dev server only: lets the admin dashboard read runs from `npm run bench` (bench/results/*.json). */
function benchFiles(): Plugin {
  return {
    name: "practice-lab:bench-files",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__bench", async (request, response) => {
        try {
          const name = decodeURIComponent((request.url ?? "/").replace(/^\//, "").split("?")[0]!);
          if (!name) {
            const files = (await readdir(BENCH_RESULTS).catch(() => [] as string[])).filter((f) => f.endsWith(".json")).sort().reverse();
            const runs = await Promise.all(files.map(async (f) => {
              const run = JSON.parse(await readFile(`${BENCH_RESULTS}/${f}`, "utf8")) as Record<string, unknown>;
              return { ...run, results: undefined };
            }));
            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify(runs));
            return;
          }
          if (!/^[\w-]+$/.test(name)) throw new Error("bad name");
          response.setHeader("Content-Type", "application/json");
          response.end(await readFile(`${BENCH_RESULTS}/${name}.json`, "utf8"));
        } catch {
          response.statusCode = 404;
          response.end();
        }
      });
    },
  };
}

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
    templateManifests(),
    // The admin page's change log: this checkout's recent commits.
    changelog(),
    templateAdded(),
    watchTemplates(),
    benchFiles(),
    // Set by scripts/build-prod.mjs from deploy.json.
    publicPages({ templatesDir: TEMPLATES, siteUrl: process.env.VITE_SITE_URL, analyticsToken: process.env.VITE_CF_ANALYTICS_TOKEN }),
  ],
  // Prebundle the transcription worker dependency before the first model request in dev.
  optimizeDeps: { include: ["@spotify/basic-pitch"] },
  // CSS Modules (*.module.css): readable scoped names like "day-card_x7f2a", unique per file.
  css: { modules: { generateScopedName: "[local]_[hash:base64:5]" } },
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
    // The generation API (apps/server). Same-origin in the browser, like a hosting rewrite would be.
    proxy: { "/api": "http://127.0.0.1:8787" },
  },
  preview: { host: "localhost", port: 5173, strictPort: true },
});
