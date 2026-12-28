import { readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { publicPages } from "./prerender.ts";
import { templateManifests } from "./template-manifests.ts";
import { changelog } from "./changelog-plugin.ts";
import { repoFiles } from "../worker/repo-files-plugin.ts";
import { templateAdded } from "./template-added-plugin.ts";
import { runtimePreload } from "./runtime-preload.ts";
import { armTotals, normalizePromptRun } from "./src/admin/prompt-bench.ts";

const TEMPLATES = fileURLToPath(new URL("../../templates", import.meta.url));
const BENCH_RESULTS = fileURLToPath(
  new URL("../../bench/results", import.meta.url),
);

/** A rating or score from the local prompt comparison, merged into its run file. */
function mergeRatings(run: Record<string, unknown>, body: unknown) {
  const { ratings, scores } = (body ?? {}) as {
    ratings?: Record<string, unknown>;
    scores?: Record<string, number | null>;
  };
  if (ratings && typeof ratings === "object")
    run.ratings = { ...(run.ratings as object | undefined), ...ratings };
  if (scores && typeof scores === "object")
    for (const result of (run.results ?? []) as Record<string, unknown>[]) {
      const key = `${result.fixtureId}__${result.arm}__${result.rep}`;
      if (key in scores) {
        const score = scores[key];
        if (typeof score === "number" && score >= 1 && score <= 10)
          result.score = score;
        else delete result.score;
      }
    }
}

/**
 * Dev server only: lets the admin dashboard read runs from `npm run bench`: the model comparison's
 * (bench/results/*.json at /__bench) and the prompt comparison's (bench/results/prompt/*.json at
 * /__bench-prompt, listed with totals per arm).
 */
function benchFiles(): Plugin {
  const serve = (
    folder: string,
    summary: (run: Record<string, unknown>) => Record<string, unknown>,
    update?: (run: Record<string, unknown>, body: unknown) => void,
  ) =>
    async function (
      request: { url?: string; method?: string },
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
          // A file that isn't a run (no id or results, half written, or another tool's output such as a
          // first-run summary) is left out, not the whole list.
          const runs = (
            await Promise.all(
              files.map(async (f) => {
                try {
                  const run = JSON.parse(
                    await readFile(`${folder}/${f}`, "utf8"),
                  ) as Record<string, unknown>;
                  if (typeof run.id !== "string" || !Array.isArray(run.results))
                    return [];
                  return [summary(run)];
                } catch {
                  return [];
                }
              }),
            )
          ).flat();
          response.setHeader("Content-Type", "application/json");
          response.end(JSON.stringify(runs));
          return;
        }
        if (!/^[\w-]+$/.test(name)) throw new Error("bad name");
        if (request.method === "POST" && update) {
          const chunks: Buffer[] = [];
          for await (const chunk of request as AsyncIterable<Buffer>)
            chunks.push(chunk);
          const file = `${folder}/${name}.json`;
          const run = JSON.parse(await readFile(file, "utf8")) as Record<
            string,
            unknown
          >;
          update(run, JSON.parse(Buffer.concat(chunks).toString("utf8")));
          await writeFile(file, JSON.stringify(run, null, 2));
          response.setHeader("Content-Type", "application/json");
          response.end("{}");
          return;
        }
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
        serve(
          `${BENCH_RESULTS}/prompt`,
          (run) => {
            let totals: unknown;
            try {
              totals = armTotals(normalizePromptRun(run));
            } catch {
              totals = undefined;
            }
            return { ...run, results: undefined, totals };
          },
          mergeRatings,
        ),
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
    transform(code, id) {
      if (!id.includes("/src/i18n/locales/") || !id.endsWith(".ts")) return;
      // The reward forms are tree-shaken, but their offers would survive in
      // every dictionary. scripts/i18n.ts writes one entry per line.
      const rewardKeys = [
        "Report the AI limit",
        "Paid AI stopped with a spending limit.",
        "Practice Lab is still in testing, so its AI spending",
        "Thanks for the report! We'll add your",
        "Share your feedback",
        "Tell us what's confusing, broken, slow or missing",
        "If we use your feedback, we'll add",
        "Thanks! We read every message. If we use yours",
      ];
      return code
        .split("\n")
        .filter((line) => {
          const entry = line.trimStart();
          return !rewardKeys.some((key) => entry.startsWith('"' + key));
        })
        .join("\n");
    },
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

/**
 * The reverse for the website: app-only modules become empty ones, so the website's build carries none of
 * their code or the Capacitor plugins they import. Each is only ever loaded behind IS_NATIVE; the stub
 * keeps the same export names. (Older app-only modules such as native/save-file.ts are still emitted as
 * chunks the website never loads.)
 */
const NATIVE_ONLY: Record<string, string> = {
  "/src/native/shell.ts":
    "export const startNativeShell = () => {}; export const hideSplash = () => {};",
  "/src/app/NativeVersionGate.tsx":
    "export const NativeVersionGate = () => null; export const AppUpdateNote = () => null;",
  "/src/native/app-info.ts": "export const appInfo = async () => null;",
  "/src/native/shortcuts.ts":
    "export const FIXED_SHORTCUTS = {}; export const lastToolShortcut = () => null; export const nativeLastTool = () => ({ opened() {}, forget() {} });",
};
function leaveOutOfWebsite(): Plugin {
  const prefix = "\0practice-lab:native-only:";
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
      const file = Object.keys(NATIVE_ONLY).find((path) =>
        resolved?.id.endsWith(path),
      );
      return file ? prefix + file : null;
    },
    load(id) {
      return id.startsWith(prefix)
        ? (NATIVE_ONLY[id.slice(prefix.length)] ?? null)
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
    // The phone apps keep loading the runtime in the frame: they may run their own copy of the sandbox.
    runtimePreload(
      process.env.VITE_TARGET === "native"
        ? undefined
        : process.env.VITE_SANDBOX_ORIGIN,
    ),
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
  ...(process.env.PL_E2E_ID && /^[0-9a-f-]{36}$/.test(process.env.PL_E2E_ID)
    ? { cacheDir: "node_modules/.vite-e2e-" + process.env.PL_E2E_ID }
    : {}),
  server: {
    ...(process.env.PL_E2E_ID && { headers: { "X-PL-Run": "app-" + process.env.PL_E2E_ID } }),
    host: "localhost",
    port: 5173,
    strictPort: true,
    // The generation API (apps/server). Same-origin in the browser, like a hosting rewrite would be.
    proxy: { "/api": "http://127.0.0.1:8787" },
  },
  preview: { host: "localhost", port: 5173, strictPort: true },
});
