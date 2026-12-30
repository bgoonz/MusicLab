import { isTemplateAvailable } from "../../../../templates/feature-flags";
import type { GeneratorSources } from "@practice-lab/generator";
import reference from "../../../../packages/sdk/REFERENCE.md?raw";
import conventions from "../../../../templates/README.md?raw";

// Bundled into the Worker by Vite, the same way the web app bundles them.
const files = import.meta.glob<string>("../../../../templates/*.html", {
  query: "?raw",
  import: "default",
  eager: true,
});

// One-tool versions of curated examples that a merge made longer (GeneratorSources.examples).
const exampleFiles = import.meta.glob<string>(
  "../../../../packages/generator/examples/*.html",
  { query: "?raw", import: "default", eager: true },
);

/** The SDK reference and templates the model learns the tool format from. */
export const sources: GeneratorSources = {
  reference,
  conventions,
  templates: Object.entries(files)
    .map(([path, source]) => ({ file: path.replace(/^.*\//, ""), source }))
    .filter(({ file }) => isTemplateAvailable(file.slice(0, -5))),
  examples: Object.entries(exampleFiles).map(([path, source]) => ({
    file: path.replace(/^.*\//, ""),
    source,
  })),
};
