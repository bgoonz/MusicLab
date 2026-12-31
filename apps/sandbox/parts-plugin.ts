import { leanZod } from "../../packages/protocol/lean-zod.ts";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build, type InlineConfig, type Plugin } from "vite";
import { PART_NAMES } from "../../packages/sdk/src/source.ts";

const OPTIONAL = new URL("../../packages/sdk/src/optional.ts", import.meta.url);
/** Each part's line in optional.ts: `theory: () => import("./theory"),`. */
const PART_LINE = /^ {2}"?([\w-]+)"?: \(\) => import\("\.(\/[\w/-]+)"\),$/gm;
/** Its module: "theory" → "/theory". */
const PART_MODULES = new Map(
  [...readFileSync(OPTIONAL, "utf8").matchAll(PART_LINE)].map(
    ([, name, path]) => [name!, path!],
  ),
);

/**
 * run.html's own script, which picks the runtime to load. For an address that names parts this SDK knows
 * (sandboxAddress in the SDK's source.ts: the site's own templates), the split one, with those parts' files asked for
 * beside it (`split` is its script and what that imports). For any other tool the whole SDK in one file: many small ones take longer. What `lab` has is
 * lean.ts's to decide, the same way. It asks for the files at once and runs the runtime when the page is all there.
 * `run` is false in warm.html, which only downloads.
 */
export const runtimeScript = (
  { split, whole }: { split: string[]; whole: string },
  files: Record<string, string[]>,
  run: boolean,
) =>
  `(function(p){var m=/^#parts=([\\w,-]*)$/.exec(location.hash),n=m&&m[1]?m[1].split(","):[],s=m&&n.every(function(x){return Object.hasOwn(p,x)}),d={};function a(f){if(d[f])return;d[f]=1;var l=document.createElement("link");l.rel="modulepreload";l.crossOrigin="";l.href=f;document.head.appendChild(l)}var r=s?${JSON.stringify(split)}:[${JSON.stringify(whole)}];r.forEach(a);if(s)n.forEach(function(x){p[x].forEach(a)});${
    run
      ? `document.addEventListener("DOMContentLoaded",function(){var e=document.createElement("script");e.type="module";e.crossOrigin="";e.src=r[0];document.head.appendChild(e)})`
      : ""
  }})(${JSON.stringify(files).replace(/</g, "\\u003c")})`;

/** optional.ts with every part imported at once instead of when asked for. */
function partsInOneFile(): Plugin {
  return {
    name: "practice-lab:parts-in-one-file",
    enforce: "pre",
    transform(code, id) {
      if (!id.endsWith("/packages/sdk/src/optional.ts")) return null;
      const imports: string[] = [];
      const joined = code.replace(PART_LINE, (_line, name, path) => {
        const local = `part${imports.length}`;
        imports.push(`import * as ${local} from ".${path}";`);
        return `  "${name}": () => Promise.resolve(${local}),`;
      });
      if (imports.length !== PART_NAMES.length)
        throw new Error("optional.ts no longer lists each part on a line.");
      return { code: `${imports.join("")}${joined}`, map: null };
    },
  };
}

/**
 * Two runtimes for run.html: one split into the SDK's optional parts (packages/sdk/src/optional.ts), whose files
 * download beside it, and one with all of them in it. `shared` is what both builds have in common.
 */
export function partFiles(shared: InlineConfig): Plugin {
  return {
    name: "practice-lab:part-files",
    apply: "build",
    enforce: "post",
    generateBundle: {
      order: "post",
      async handler(_options, bundle) {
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

        const entry =
          /\s*<script type="module"[^>]* src="(\/assets\/run-[^"]+\.js)"><\/script>/;
        const runtime = entry.exec(html)?.[1];
        if (!runtime) throw new Error("run.html has no script of its own.");
        // What Vite preloads for it, which the one file doesn't need.
        const beside =
          /\s*<link rel="modulepreload"[^>]* href="(\/assets\/[^"]+\.js)">/g;
        const split = [
          runtime,
          ...[...html.matchAll(beside)].map(([, file]) => file!),
        ];

        const { build: shape, ...rest } = shared;
        const made = await build({
          ...rest,
          configFile: false,
          logLevel: "warn",
          publicDir: false,
          plugins: [leanZod(), partsInOneFile()],
          build: {
            ...shape,
            write: false,
            watch: null,
            rollupOptions: {
              ...shape?.rollupOptions,
              input: {
                "run-whole": fileURLToPath(
                  new URL("./src/run.ts", import.meta.url),
                ),
              },
            },
          },
        });
        const outputs = (Array.isArray(made) ? made : [made]).flatMap((one) =>
          "output" in one ? one.output : [],
        );
        const whole = outputs.find((f) => f.type === "chunk" && f.isEntry);
        if (!whole) throw new Error("The whole SDK has no file.");
        for (const file of outputs) {
          // What both builds load on demand is often the same file.
          if (bundle[file.fileName]) continue;
          this.emitFile({
            type: "asset",
            fileName: file.fileName,
            source: file.type === "chunk" ? file.code : file.source,
          });
        }

        const scripts = { split, whole: `/${whole.fileName}` };
        // Ahead of the stylesheet, which a script after it would wait for.
        page.source = html
          .replace(entry, "")
          .replace(beside, "")
          .replace(
            "</title>",
            () =>
              `</title>\n    <script>${runtimeScript(scripts, files, true)}</script>`,
          );
        // The same downloads and nothing run, for browsers that can't start a tool before the app
        // (apps/web/head-start.js): the page asks for them in a hidden frame while the app loads.
        this.emitFile({
          type: "asset",
          fileName: "warm.html",
          source: `<!doctype html><title>Practice Lab</title><script>${runtimeScript(scripts, files, false)}</script>`,
        });
      },
    },
  };
}
