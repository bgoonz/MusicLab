import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { publicPages } from "./prerender.ts";
import { templateManifests } from "./template-manifests.ts";
import { changelog } from "./changelog-plugin.ts";
import { repoFiles } from "../worker/repo-files-plugin.ts";
import { templateAdded } from "./template-added-plugin.ts";
import { armTotals, normalizePromptRun } from "./src/admin/prompt-bench.ts";

const TEMPLATES = fileURLToPath(new URL("../../templates", import.meta.url));
const BENCH_RESULTS = fileURLToPath(
  new URL("../../bench/results", import.meta.url),
);

/**
 * Dev server only: lets the admin dashboard read runs from `npm run bench`: the model comparison's
 * (bench/results/*.json at /__bench) and the prompt comparison's (bench/results/prompt/*.json at
 * /__bench-prompt, listed with totals per arm).
 */
function benchFiles(): Plugin {
  const serve = (
    folder: string,
    summary: (run: Record<string, unknown>) => Record<string, unknown>,
  ) =>
    async function (
      request: { url?: string },
      response: {
        statusCode: number;
        setHeader(name: string, value: string): void;
        end(body?: string): void;
      },
    ) {
      try {
        const name = decodeURIComponent(
          (request.url ?? "/").replace(/^\//, "").split("?")[0]!,
        );
        if (!name) {
          const files = (await readdir(folder).catch(() => [] as string[]))
            .filter((f) => f.endsWith(".json"))
            .sort()
            .reverse();
          const runs = await Promise.all(
            files.map(async (f) =>
              summary(
                JSON.parse(await readFile(`${folder}/${f}`, "utf8")) as Record<
                  string,
                  unknown
                >,
              ),
            ),
          );
          response.setHeader("Content-Type", "application/json");
          response.end(JSON.stringify(runs));
          return;
        }
        if (!/^[\w-]+$/.test(name)) throw new Error("bad name");
        response.setHeader("Content-Type", "application/json");
        response.end(await readFile(`${folder}/${name}.json`, "utf8"));
      } catch {
        response.statusCode = 404;
        response.end();
      }
    };
  return {
    name: "practice-lab:bench-files",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(
        "/__bench-prompt",
        serve(`${BENCH_RESULTS}/prompt`, (run) => {
          let totals: unknown;
          try {
            totals = armTotals(normalizePromptRun(run));
          } catch {
            totals = undefined;
          }
          return { ...run, results: undefined, totals };
        }),
      );
      server.middlewares.use(
        "/__bench",
        serve(BENCH_RESULTS, (run) => ({ ...run, results: undefined })),
      );
    },
  };
}

/**
 * The iOS and Android app's build (VITE_TARGET=native, scripts/build-prod.mjs native) leaves out the pages
 * that stay on the website. App.tsx never imports them there, but Rollup still emits a chunk for a dynamic
 * import in a dead branch, so their code would ship inside the app unused. Each becomes an empty module.
 */
const WEB_ONLY_PAGES = [
  "/src/workshop/WorkshopPage.tsx",
  "/src/admin/AdminPage.tsx",
];
function leaveOutOfNative(): Plugin {
  const stub = "\0practice-lab:web-only-page";
  return {
    name: "practice-lab:leave-out-of-native",
    apply: () => process.env.VITE_TARGET === "native",
    enforce: "pre",
    async resolveId(source, importer, options) {
      const resolved = await this.resolve(source, importer, {
        ...options,
        skipSelf: true,
      });
      return resolved &&
        WEB_ONLY_PAGES.some((page) => resolved.id.endsWith(page))
        ? stub
        : null;
    },
    load(id) {
      return id === stub
        ? "export const WorkshopPage = () => null; export const AdminPage = () => null;"
        : null;
    },
  };
}

/** The reverse for the website: the app's native shell (src/native/shell.ts, Capacitor plugins) becomes empty. */
function leaveOutOfWebsite(): Plugin {
  const stub = "\0practice-lab:native-only";
  return {
    name: "practice-lab:leave-out-of-website",
    apply: (_config, env) =>
      env.command === "build" && process.env.VITE_TARGET !== "native",
    enforce: "pre",
    async resolveId(source, importer, options) {
      const resolved = await this.resolve(source, importer, {
        ...options,
        skipSelf: true,
      });
      return resolved?.id.endsWith("/src/native/shell.ts") ? stub : null;
    },
    load(id) {
      return id === stub
        ? "export const startNativeShell = () => {}; export const hideSplash = () => {};"
        : null;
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
    leaveOutOfNative(),
    leaveOutOfWebsite(),
    templateManifests(),
    // The admin page's change log: this checkout's recent commits.
    changelog(),
    // /dev/admin?docs=real only (dev-docs.ts): which repository files a doc may link to.
    repoFiles(),
    templateAdded(),
    watchTemplates(),
    benchFiles(),
    // Set by scripts/build-prod.mjs from deploy.json.
    publicPages({
      templatesDir: TEMPLATES,
      siteUrl: process.env.VITE_SITE_URL,
      analyticsToken: process.env.VITE_CF_ANALYTICS_TOKEN,
      native: process.env.VITE_TARGET === "native",
    }),
  ],
  // scripts/build-prod.mjs native builds the iOS and Android app into dist-native, so it never
  // overwrites the website build in dist that Firebase Hosting deploys.
  build: { outDir: process.env.WEB_OUT_DIR || "dist" },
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
