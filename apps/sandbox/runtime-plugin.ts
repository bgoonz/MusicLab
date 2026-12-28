import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { APP_ORIGINS } from "./config.mjs";

/** The list of the runtime's files, for the app to fetch before the frame asks (apps/web/runtime-preload.ts). */
export const RUNTIME_LIST = "runtime.json";

/** The built page's module script and its preloads, entry first, and the page without them. */
export function takeRuntimeFiles(html: string): {
  files: string[];
  html: string;
} {
  const entry: string[] = [];
  const preloads: string[] = [];
  const rest = html
    .replace(
      /\s*<script type="module"[^>]*\ssrc="([^"]+)"[^>]*><\/script>/g,
      (_all, src: string) => (entry.push(src), ""),
    )
    .replace(
      /\s*<link rel="modulepreload"[^>]*\shref="([^"]+)"[^>]*>/g,
      (_all, href: string) => (preloads.push(href), ""),
    );
  return { files: [...entry, ...preloads], html: rest };
}

/** runtime-boot.js as it goes in the page: its lists filled in, comments and indentation out. */
export function bootScript(
  files: readonly string[],
  origins: readonly string[],
  source = readFileSync(new URL("./runtime-boot.js", import.meta.url), "utf8"),
): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/^\s+/gm, "")
    .replace("__RUNTIME_FILES__", () => JSON.stringify(files))
    .replace("__APP_ORIGINS__", () => JSON.stringify(origins));
}

/** run.html starts through runtime-boot.js instead of a module script, and runtime.json lists its files. */
export function runtimeBoot(): Plugin {
  return {
    name: "practice-lab:runtime-boot",
    apply: "build",
    enforce: "post",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const page = bundle["run.html"];
        if (page?.type !== "asset")
          throw new Error("The build has no run.html.");
        const { files, html } = takeRuntimeFiles(String(page.source));
        if (!files.length)
          throw new Error("run.html has no module script to start.");
        // Ahead of the stylesheet, which an inline script after it would wait for.
        page.source = html.replace(
          "<title>",
          () => `<script>${bootScript(files, APP_ORIGINS)}</script>\n    <title>`,
        );
        this.emitFile({
          type: "asset",
          fileName: RUNTIME_LIST,
          source: JSON.stringify({ files }),
        });
      },
    },
  };
}
