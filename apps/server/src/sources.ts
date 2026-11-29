import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { GeneratorSources } from "@practice-lab/generator";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/** Read the SDK reference and templates fresh on each request, so edits show up without a restart. */
export async function loadSources(): Promise<GeneratorSources> {
  const templateDir = `${ROOT}templates/`;
  const files = (await readdir(templateDir)).filter((file) => file.endsWith(".html"));
  const [reference, conventions, templates] = await Promise.all([
    readFile(`${ROOT}packages/sdk/REFERENCE.md`, "utf8"),
    readFile(`${templateDir}README.md`, "utf8"),
    Promise.all(files.map(async (file) => ({ file, source: await readFile(`${templateDir}${file}`, "utf8") }))),
  ]);
  return { reference, conventions, templates };
}

export const ENV_FILE = `${ROOT}.env`;
