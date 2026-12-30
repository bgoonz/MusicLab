import { readFile } from "node:fs/promises";
import type { Plugin } from "vite";

const QUERY = "?lab-manifest";
const CARD_QUERY = "?lab-manifest-card";
/** The same block parseToolFile reads (packages/protocol/src/tool-file.ts). */
const MANIFEST_TAG =
  /<script\s+type=["']application\/lab-manifest["']\s*>([\s\S]*?)<\/script>/i;

/**
 * `import manifest from "x.html?lab-manifest"` gives just a tool file's manifest: its title,
 * category, description and settings, without the HTML. The app lists and searches every template
 * from these, and loads a template's HTML only when it opens it (src/library/templates/templates.ts).
 * `?lab-manifest-card` leaves out the instructions and settings, five sixths of it: every page has these.
 * The value is `{ manifest }` (unchecked JSON; the app validates it) or `{ error }`.
 */
export function templateManifests(): Plugin {
  return {
    name: "practice-lab:template-manifests",
    async load(id) {
      const card = id.endsWith(CARD_QUERY);
      if (!card && !id.endsWith(QUERY)) return null;
      const file = id.slice(0, -(card ? CARD_QUERY : QUERY).length);
      this.addWatchFile(file);
      const source = await readFile(file, "utf8");
      const match = MANIFEST_TAG.exec(source);
      let value: { manifest: unknown } | { error: string };
      if (!match)
        value = {
          error: 'Missing <script type="application/lab-manifest"> block.',
        };
      else {
        try {
          const manifest = JSON.parse(match[1] ?? "") as Record<
            string,
            unknown
          >;
          if (card) {
            delete manifest.instructions;
            delete manifest.settings;
          }
          value = { manifest };
        } catch (error) {
          value = {
            error: `Manifest is not valid JSON: ${(error as Error).message}`,
          };
        }
      }
      return `export default ${JSON.stringify(value)};`;
    },
  };
}
