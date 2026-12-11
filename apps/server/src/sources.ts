import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { isTemplateAvailable } from "../../../templates/feature-flags";
import type { GeneratorSources } from "@practice-lab/generator";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/** Read the SDK reference and templates fresh on each request, so edits show up without a restart. */
export async function loadSources(): Promise<GeneratorSources> {
  const templateDir = `${ROOT}templates/`;
  const files = (await readdir(templateDir)).filter(
    (file) => file.endsWith(".html") && isTemplateAvailable(file.slice(0, -5)),
  );
  // One-tool versions of curated examples that a merge made longer (GeneratorSources.examples).
  const exampleDir = `${ROOT}packages/generator/examples/`;
  const exampleFiles = (await readdir(exampleDir)).filter((file) =>
    file.endsWith(".html"),
  );
  const [reference, conventions, templates, examples] = await Promise.all([
    readFile(`${ROOT}packages/sdk/REFERENCE.md`, "utf8"),
    readFile(`${templateDir}README.md`, "utf8"),
    Promise.all(
      files.map(async (file) => ({
        file,
        source: await readFile(`${templateDir}${file}`, "utf8"),
      })),
    ),
    Promise.all(
      exampleFiles.map(async (file) => ({
        file,
        source: await readFile(`${exampleDir}${file}`, "utf8"),
      })),
    ),
  ]);
  return { reference, conventions, templates, examples };
}

export const ENV_FILE = `${ROOT}.env`;
