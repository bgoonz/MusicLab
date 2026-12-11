import {
  ToolFileError,
  lintToolHtml,
  parseToolFile,
  type Tool,
} from "@practice-lab/protocol";
import { structureProblems } from "./structure";

const MANIFEST =
  /<script\s+type=["']application\/lab-manifest["']\s*>([\s\S]*?)<\/script>/i;

/** Pull the tool file and the short summary out of a model reply. */
export function extractToolFile(
  reply: string,
): { file: string; summary: string } | null {
  const fences = [...reply.matchAll(/```(?:html)?[^\n]*\n([\s\S]*?)```/g)];
  const fenced = fences.find((m) => MANIFEST.test(m[1] ?? ""));
  let file: string | undefined;
  let before = "";
  if (fenced) {
    file = fenced[1];
    before = reply.slice(0, fenced.index);
  } else {
    // No closing fence (or no fence at all): take everything from the manifest on.
    const start = reply.search(
      /<script\s+type=["']application\/lab-manifest["']/i,
    );
    if (start < 0) return null;
    file = reply.slice(start).replace(/```\s*$/, "");
    before = reply.slice(0, start).replace(/```(?:html)?\s*$/, "");
  }
  const summary = before
    .replace(/```[\s\S]*$/, "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 400);
  return { file: file!.trim(), summary };
}

function slug(title: string) {
  return (
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "tool"
  );
}

function suffix() {
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * What kind of problem made an answer unusable: a label for measurement (Build usage counts them, step 5
 * of docs/plans/ai-build-cost-and-speed.md), never the problem's text.
 */
export type ProblemKind =
  | "truncated"
  | "no-file"
  | "manifest"
  | "lint"
  | "structure"
  | "unknown-sdk-name"
  | "edit-failed";

export type Finalized =
  | { ok: true; tool: Tool; warnings: string[] }
  | { ok: false; problems: string[]; kinds: ProblemKind[] };

/**
 * Turn a model-written file into a valid tool. Fields the app owns (id, version, SDK version)
 * are set here rather than trusted from the model.
 */
export function finalizeTool(file: string, base?: Tool): Finalized {
  const match = MANIFEST.exec(file);
  if (!match)
    return {
      ok: false,
      problems: [
        'The file must start with a <script type="application/lab-manifest"> block.',
      ],
      kinds: ["manifest"],
    };

  let manifest: Record<string, unknown>;
  try {
    manifest = JSON.parse(match[1] ?? "") as Record<string, unknown>;
  } catch (error) {
    return {
      ok: false,
      problems: [`The manifest is not valid JSON: ${(error as Error).message}`],
      kinds: ["manifest"],
    };
  }
  const title =
    typeof manifest.title === "string" ? manifest.title : "Practice tool";
  manifest.id = base ? base.manifest.id : `${slug(title)}-${suffix()}`;
  manifest.version = base ? base.manifest.version + 1 : 1;
  manifest.sdkVersion = "0";
  manifest.permissions ??= [];

  const patched = file.replace(
    match[0],
    `<script type="application/lab-manifest">${JSON.stringify(manifest).replace(/</g, "\\u003c")}</script>`,
  );
  let tool: Tool;
  try {
    tool = parseToolFile(patched);
  } catch (error) {
    return {
      ok: false,
      problems: [
        error instanceof ToolFileError ? error.message : String(error),
      ],
      kinds: ["manifest"],
    };
  }
  const lint = lintToolHtml(tool.html).map((problem) => problem.message);
  if (!/<script[\s>]/i.test(tool.html))
    lint.push("The tool has no <script>; it needs code to do anything.");
  const structure = structureProblems(tool.html);
  const problems = [...lint, ...structure];
  return problems.length
    ? {
        ok: false,
        problems,
        kinds: [
          ...(lint.length ? (["lint"] as const) : []),
          ...(structure.length ? (["structure"] as const) : []),
        ],
      }
    : { ok: true, tool, warnings: [] };
}
