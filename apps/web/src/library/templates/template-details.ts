import { ToolManifestSchema, type ToolManifest } from "@practice-lab/protocol";

/**
 * Every template's whole manifest, instructions and settings too: the planner tells the AI which settings each
 * has. Only for code that loads when it's opened (services/ai/planner.ts): templates.ts has what every page needs.
 */
const manifests = import.meta.glob<{ manifest: unknown } | { error: string }>(
  "../../../../../templates/*.html",
  { query: "?lab-manifest", import: "default", eager: true },
);

export const TEMPLATE_DETAILS: ReadonlyMap<string, ToolManifest> = new Map(
  Object.entries(manifests).flatMap(([path, value]) => {
    const parsed =
      "error" in value ? null : ToolManifestSchema.safeParse(value.manifest);
    return parsed?.success
      ? [[path.replace(/^.*\/|\.html$/g, ""), parsed.data] as const]
      : [];
  }),
);
