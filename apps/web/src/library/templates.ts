import { CATEGORIES, parseToolFile, type Category, type Tool } from "@practice-lab/protocol";

export interface Template {
  file: string;
  source: string;
  tool: Tool | null;
}

// Templates live at the repo root (templates/) because the AI server will read them too.
const files = import.meta.glob<string>("../../../../templates/*.html", { query: "?raw", import: "default", eager: true });

export const TEMPLATES: Template[] = Object.entries(files)
  .map(([path, source]) => {
    const file = path.replace(/^.*\/|\.html$/g, "");
    let tool: Tool | null = null;
    try {
      tool = parseToolFile(source);
    } catch (error) {
      console.error(`Template ${file} is invalid:`, error);
    }
    return { file, source, tool };
  })
  .sort((a, b) => (a.tool?.manifest.title ?? a.file).localeCompare(b.tool?.manifest.title ?? b.file));

/** Templates grouped by category, in the order categories are defined. Invalid files go last. */
export function groupByCategory(templates: Template[]) {
  const groups: { category: Category | "Invalid"; templates: Template[] }[] = [];
  for (const category of [...CATEGORIES, "Invalid" as const]) {
    const members = templates.filter((t) => (t.tool?.manifest.category ?? "Invalid") === category);
    if (members.length) groups.push({ category, templates: members });
  }
  return groups;
}

/** The template the playground opens first. */
export const DEFAULT_TEMPLATE = TEMPLATES.find((t) => t.file === "gap-click-ramp") ?? TEMPLATES[0]!;
