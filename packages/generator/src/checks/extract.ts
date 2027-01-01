import {
  ToolFileError,
  lintToolHtml,
  lowerTags,
  parseToolFile,
  type Tool,
} from "@practice-lab/protocol";
import { fencedBlocks, manifestSpan, nextScript } from "./html-scan";
import { toolCode } from "./sdk-check";
import { structureProblems } from "./structure";

function hasScriptElement(html: string): boolean {
  const lower = lowerTags(html);
  let i = 0;
  while (i < lower.length) {
    const at = lower.indexOf("<script", i);
    if (at < 0) return false;
    const next = lower[at + 7];
    if (next === undefined || next === ">" || /\s/.test(next)) return true;
    i = at + 7;
  }
  return false;
}

/** Drop one trailing ``` (and ```html when `html` is set) plus the whitespace after it. */
function withoutClosingFence(text: string, html = false): string {
  let i = text.length;
  while (i > 0 && /\s/.test(text[i - 1]!)) i--;
  if (html && text.slice(i - 7, i) === "```html") return text.slice(0, i - 7);
  return text.slice(i - 3, i) === "```" ? text.slice(0, i - 3) : text;
}

/** The ``` that closes a tool's fence, from just after its manifest: not one inside a script, such as in a string. */
function closingFence(text: string, from: number): number {
  for (;;) {
    const fence = text.indexOf("```", from);
    const script = fence < 0 ? null : nextScript(text, from);
    if (!script || script.start > fence) return fence;
    from = script.end;
  }
}

/**
 * When a reply holds more than one tool (a draft, then a rewrite), the last whole one; null when it holds one
 * or none, or none is whole. Each starts at a manifest with a fence before it and runs to its closing fence.
 */
function lastWholeTool(reply: string): string | null {
  const files: string[] = [];
  let at = 0;
  for (;;) {
    const span = manifestSpan(reply.slice(at));
    if (!span) break;
    const start = at + span.start;
    const end = at + span.end;
    if (reply.slice(at, start).includes("```")) {
      // Only up to the next tool: a draft that stopped mid-script has no end of its own.
      const next = manifestSpan(reply.slice(end));
      const own = reply.slice(start, next ? end + next.start : undefined);
      const fence = closingFence(own, end - start);
      files.push(own.slice(0, fence < 0 ? undefined : fence).trim());
    }
    at = end;
  }
  if (files.length < 2) return null;
  const whole = (file: string) =>
    /<\/(?:script|html|body)>$/i.test(
      file.replace(/(?:\s|<!--[^>]*-->)+$/, ""),
    ) &&
    hasScriptElement(file.slice(manifestSpan(file)!.end)) &&
    !structureProblems(file).length;
  return files.reverse().find(whole) ?? null;
}

/** Pull the tool file and the short summary out of a model reply. */
export function extractToolFile(
  reply: string,
): { file: string; summary: string } | null {
  const rewritten = lastWholeTool(reply);
  if (rewritten) {
    const intro = reply.slice(0, reply.indexOf("```"));
    return {
      file: rewritten,
      summary: intro.trim().replace(/\s+/g, " ").slice(0, 400),
    };
  }
  const fences = fencedBlocks(reply);
  const fenced = fences.find((block) => manifestSpan(block.body));
  let file: string | undefined;
  let before = "";
  if (fenced) {
    const body = reply.slice(reply.indexOf("\n", fenced.index) + 1);
    const fence = closingFence(body, manifestSpan(fenced.body)!.end);
    file = body.slice(0, fence < 0 ? undefined : fence);
    before = reply.slice(0, fenced.index);
  } else {
    // No closing fence (or no fence at all): take everything from the manifest on.
    const span = manifestSpan(reply);
    if (!span) return null;
    file = withoutClosingFence(reply.slice(span.start));
    before = withoutClosingFence(reply.slice(0, span.start), true);
  }
  const fence = before.indexOf("```");
  const summary = (fence < 0 ? before : before.slice(0, fence))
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
 * of docs/plans/ai-and-money/ai-build-cost-and-speed.md), never the problem's text.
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
  const match = manifestSpan(file);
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
    manifest = JSON.parse(match.body) as Record<string, unknown>;
    if (!manifest || typeof manifest !== "object" || Array.isArray(manifest))
      throw new Error("it must be a JSON object.");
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

  const patched =
    file.slice(0, match.start) +
    `<script type="application/lab-manifest">${JSON.stringify(manifest).replace(/</g, "\\u003c")}</script>` +
    file.slice(match.end);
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
  const lint = lintToolHtml(tool.html, toolCode(tool.html)).map(
    (problem) => problem.message,
  );
  if (!hasScriptElement(tool.html))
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
