import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { PART_NAMES } from "../../packages/sdk/src/source.ts";

/** Each part's module, as optional.ts loads it: `theory: () => import("./theory")` → "/theory.ts". */
const PART_MODULES = new Map(
  [
    ...readFileSync(
      new URL("../../packages/sdk/src/optional.ts", import.meta.url),
      "utf8",
    ).matchAll(/^ {2}"?([\w-]+)"?: \(\) => import\("\.(\/[\w/-]+)"\),$/gm),
  ].map(([, name, path]) => [name!, path!]),
);

/**
 * In run.html's head: ask for the files of the parts named after the #, or of them all (sandboxAddress in the SDK's
 * source.ts). What to run is lean.ts's to decide.
 */
const script = (files: Record<string, string[]>) =>
  `(function(p){var m=/^#parts=(.*)$/.exec(location.hash);(m?m[1].split(","):Object.keys(p)).forEach(function(n){(Object.hasOwn(p,n)?p[n]:[]).forEach(function(f){if(document.querySelector('link[href="'+f+'"]'))return;var l=document.createElement("link");l.rel="modulepreload";l.crossOrigin="";l.href=f;document.head.appendChild(l)})})})(${JSON.stringify(files).replace(/</g, "\\u003c")})`;

/**
 * run.html knows which files each optional part of the SDK is in (packages/sdk/src/optional.ts), so a tool's parts
 * download beside the runtime rather than after it has run.
 */
export function partFiles(): Plugin {
  return {
    name: "practice-lab:part-files",
    apply: "build",
    enforce: "post",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const page = bundle["run.html"];
        if (page?.type !== "asset")
          throw new Error("The build has no run.html.");
        const chunks = Object.values(bundle).filter((f) => f.type === "chunk");
        const html = String(page.source);
        const files: Record<string, string[]> = {};
        for (const name of PART_NAMES) {
          const path = `/packages/sdk/src${PART_MODULES.get(name)}`;
          const start = chunks.find((chunk) =>
            chunk.moduleIds.some(
              (id) =>
                id.endsWith(`${path}.ts`) || id.endsWith(`${path}/index.ts`),
            ),
          );
          if (!start) throw new Error(`No file for the SDK part ${name}.`);
          const wanted = new Set<string>();
          const walk = (file: string) => {
            if (wanted.has(file) || html.includes(file)) return;
            wanted.add(file);
            const chunk = bundle[file];
            if (chunk?.type === "chunk") chunk.imports.forEach(walk);
          };
          walk(start.fileName);
          files[name] = [...wanted].map((file) => `/${file}`);
        }
        const parts = `<script>${script(files)}</script>`;
        page.source = html.replace("</title>", () => `</title>\n    ${parts}`);
        // The same downloads and nothing run, for browsers that can't start a tool before the app
        // (apps/web/head-start.js): the page asks for them in a hidden frame while the app loads.
        const scripts = [
          ...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g),
        ];
        this.emitFile({
          type: "asset",
          fileName: "warm.html",
          source: `<!doctype html><title>Practice Lab</title>${scripts
            .map(
              ([, file]) =>
                `<link rel="modulepreload" crossorigin href="${file}">`,
            )
            .join("")}${parts}`,
        });
      },
    },
  };
}
