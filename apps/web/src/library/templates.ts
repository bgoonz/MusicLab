import { CATEGORIES, ToolManifestSchema, parseToolFile, type Category, type Tool, type ToolManifest } from "@practice-lab/protocol";

/**
 * A template as the app lists and searches it: its manifest (title, category, description,
 * settings), without its HTML. loadTemplate() gives the whole tool when one is opened, so the app
 * doesn't download every template's HTML on the first visit.
 */
export interface Template {
  file: string;
  /** The manifest only; null when the file is invalid. */
  tool: { manifest: ToolManifest } | null;
}

type ManifestModule = { manifest: unknown } | { error: string };

// Templates live at the repo root (templates/) because the AI server will read them too.
// "?lab-manifest" gives just the manifest (template-manifests.ts); "?raw" the whole file, on demand.
const manifests = import.meta.glob<ManifestModule>("../../../../templates/*.html", { query: "?lab-manifest", import: "default", eager: true });
const sources = import.meta.glob<string>("../../../../templates/*.html", { query: "?raw", import: "default" });

const fileOf = (path: string) => path.replace(/^.*\/|\.html$/g, "");

export const TEMPLATES: Template[] = Object.entries(manifests)
  .map(([path, value]) => {
    const file = fileOf(path);
    let tool: Template["tool"] = null;
    if ("error" in value) console.error(`Template ${file} is invalid:`, value.error);
    else {
      const parsed = ToolManifestSchema.safeParse(value.manifest);
      if (parsed.success) tool = { manifest: parsed.data };
      else console.error(`Template ${file} is invalid:`, parsed.error);
    }
    return { file, tool };
  })
  .sort((a, b) => (a.tool?.manifest.title ?? a.file).localeCompare(b.tool?.manifest.title ?? b.file));

const loaders = new Map(Object.entries(sources).map(([path, load]) => [fileOf(path), load]));
const loading = new Map<string, Promise<Tool | null>>();
const loaded = new Map<string, Tool | null>();

/** A template's whole tool (manifest and HTML), loaded the first time; null when there's no valid template by that name. */
export function loadTemplate(file: string): Promise<Tool | null> {
  let tool = loading.get(file);
  if (!tool) {
    const load = loaders.get(file);
    tool = !load
      ? Promise.resolve(null)
      : load().then((source) => {
        try {
          return parseToolFile(source);
        } catch (error) {
          console.error(`Template ${file} is invalid:`, error);
          return null;
        }
      });
    loading.set(file, tool);
    // A failed download (offline) is forgotten, so opening the template again retries.
    tool.then((result) => loaded.set(file, result), () => loading.delete(file));
  }
  return tool;
}

/** The template's tool if loadTemplate() has already loaded it, so a page can draw it without waiting; undefined until then. */
export function loadedTemplate(file: string): Tool | null | undefined {
  return loaded.get(file);
}

/** Every template's file, for building tools in the browser (the AI prompt includes them). */
export function loadTemplateSources(): Promise<{ file: string; source: string }[]> {
  return Promise.all(TEMPLATES.map(async ({ file }) => ({ file, source: await loaders.get(file)!() })));
}

/** Templates grouped by category, in the order categories are defined. Invalid files go last. */
export function groupByCategory(templates: Template[]) {
  const groups: { category: Category | "Invalid"; templates: Template[] }[] = [];
  for (const category of [...CATEGORIES, "Invalid" as const]) {
    const members = templates.filter((t) => (t.tool?.manifest.category ?? "Invalid") === category);
    if (members.length) groups.push({ category, templates: members });
  }
  return groups;
}
