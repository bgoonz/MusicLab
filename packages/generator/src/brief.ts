import type {
  BriefSummary,
  Effort,
  GenerateRequest,
  GenerateUsage,
} from "@practice-lab/protocol";
import { manifestOf } from "./prompt/example-picker";
import { splitReference } from "./prompt/lean-prompt";
import { BRIEF_MATERIAL_RULE, materialBlock } from "./prompt/material";
import type { ChatModel } from "./models/openrouter";
import type { TemplateSource } from "./prompt/prompt-variants";
import { SDK_ELEMENTS, SDK_NAMESPACES } from "./checks/sdk-names";
import { wholeText } from "./whole-text";

// The Worker cuts what it sends the same way.
export { wholeText };

/**
 * The brief (step 3 of docs/plans/ai-and-money/ai-build-cost-and-speed.md; Bryan's plan-then-write idea, built
 * 11 December; on since run 2 that day: Bryan rated it 9 wins to 3, for about 30 s more per build). Before a new tool is written, one short
 * call reads only the request, the SDK's capability list and a line about each template, and answers
 * with a fixed plan: a title and one line for the musician, the SDK parts and two or three example
 * templates the tool needs (which the smaller prompt then carries), a short design for the model that
 * writes it, whether the build is hard (Opus, 5.6 or 5.5) or everyday (Sonnet), and whether a template already does
 * this. It replaces Auto's model pick for new tools. If it fails or takes too long, the build goes on
 * without it.
 */

/** Turn the brief on here (and for the bench with --brief). */
export const BRIEF_ENABLED = true;
/** A strong model that answers quickly; Opus is kept for writing hard tools. */
export const BRIEF_MODEL = "anthropic/claude-sonnet-5.5";
export const BRIEF_EFFORT: Effort = "low";
/** Room for low-effort reasoning and the answer (a design of about 150 words). */
export const BRIEF_MAX_TOKENS = 1_500;
/** The build doesn't wait longer than this for its plan. */
export const BRIEF_TIMEOUT_MS = 8_000;
/**
 * More than any plan costs on any model we offer. A plan that is too slow is stopped at the limit
 * with its cost unreported; counted as a whole build call, it could use up the room for a correction.
 */
export const BRIEF_MOST_USD = 0.15;
/** How much of the request, lesson notes and "about me" the brief reads. */
const REQUEST_CHARS = 4_000;
const LESSON_CHARS = 3_000;

/** The models a brief chooses between when the musician left it to Auto. */
export const BRIEF_EVERYDAY_MODEL = "anthropic/claude-sonnet-5.5";
/** Hard builds when the plan names no model, or one it may not have; it also stands in for BRIEF_HARDEST_MODEL. */
export const BRIEF_HARD_MODEL = "anthropic/claude-opus-5.5";
/** What the plan may name for a hard build instead (Bryan, 31 December). Same price per token. */
export const BRIEF_HARDEST_MODEL = "anthropic/claude-opus-5.6";

export interface Brief {
  /** A short name for the tool: "Silent-bar timing drill". */
  title: string;
  /** One line for the musician: "The click drops out for two bars, then says if you drifted." */
  plan: string;
  /** SDK parts the tool needs, as capability ids (`lab.x`, `lab-x`). */
  capabilities: string[];
  /** Template files that best show them, best first. */
  examples: string[];
  /** For the model that writes it: the skill, the screen, defaults, scoring, saving, pitfalls. */
  design: string;
  /** Several parts together, exact timing or recording, or a picture to follow: Opus writes it. */
  hard: boolean;
  /** Which Opus writes a hard build; absent when the plan named none, or one that isn't offered. */
  model?: string;
  /** One short sentence for the musician on why that model. */
  reason: string;
  /** A template that already does what was asked, almost exactly. */
  template?: string;
}

/** What the musician sees of the brief (the `brief` event). */
export function briefSummary(brief: Brief): BriefSummary {
  return {
    title: brief.title,
    plan: brief.plan,
    ...(brief.template ? { template: brief.template } : {}),
  };
}

/** One line per template, for choosing examples and noticing one that already fits. */
function templateLines(templates: readonly TemplateSource[]): string {
  return templates
    .map((t) => {
      const m = manifestOf(t.source);
      return `- ${t.file}: ${m.title ?? t.file}. ${(m.description ?? "").replace(/\s+/g, " ").trim()}`;
    })
    .join("\n");
}

export function buildBriefMessages(
  request: Extract<GenerateRequest, { mode: "create" }>,
  sources: { reference: string; templates: readonly TemplateSource[] },
) {
  const capabilities =
    splitReference(sources.reference).find((s) =>
      s.heading.startsWith("What the SDK gives you"),
    )?.text ?? "";
  const system = `You plan a music-practice tool for Practice Lab before another model writes it. Read the musician's request and decide what a good teacher would have them practise, which parts of the Practice SDK the tool needs, which existing templates best show those parts, and how hard the tool is to build well.

${BRIEF_MATERIAL_RULE}

The SDK's capabilities:
<capabilities>
${capabilities.trim()}
</capabilities>

The templates (file: title. what it does):
<templates>
${templateLines(sources.templates)}
</templates>

A tool that isn't hard is written by Claude Sonnet 5.5. For a hard one, choose between two models at the same price ($4 in, $20 out per million tokens):
- ${BRIEF_HARDEST_MODEL}: scores clearly higher on published coding tests; its speed on our tools hasn't been measured. The natural choice for the hardest tools.
- ${BRIEF_HARD_MODEL}: built all 4 tools in our own test, in about 67 seconds each. A good choice for other hard tools.

Answer with only a JSON object:
{"title": "a short name for the tool, under 6 words",
 "plan": "one line for the musician on what the tool will do, under 20 words",
 "capabilities": ["lab.clock", "lab.mic", "<lab-staff>", "…the SDK parts it needs"],
 "examples": ["two or three template files whose code best shows those parts, best first"],
 "design": "under 150 words for the developer: the skill trained, what is on screen, the defaults (start slow and guided), how it scores, what it saves, what is easy to get wrong",
 "hard": true when it needs several SDK parts working together, exact timing, recording, or copying a picture, otherwise false,
 "model": when hard is true, "${BRIEF_HARDEST_MODEL}" or "${BRIEF_HARD_MODEL}", otherwise null,
 "reason": "one short sentence for the musician on why it needs a stronger or a quicker model, under 15 words",
 "template": "a template file only if it already does what was asked almost exactly, otherwise null"}`;
  const pictures = request.images?.length
    ? `${request.images.length} picture(s) attached: the developer sees them, you don't. A picture to follow makes the build hard.`
    : "";
  const user = [
    materialBlock("request", wholeText(request.prompt.trim(), REQUEST_CHARS)),
    request.lesson?.trim()
      ? materialBlock(
          "lesson_notes",
          wholeText(request.lesson.trim(), LESSON_CHARS),
        )
      : "",
    request.about?.trim()
      ? materialBlock("about_the_musician", request.about.trim())
      : "",
    pictures,
  ]
    .filter(Boolean)
    .join("\n\n");
  return [
    { role: "system" as const, content: system },
    { role: "user" as const, content: user },
  ];
}

const text = (value: unknown, max: number) =>
  typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, max)
    : "";

/** A capability id as the lean prompt reads them, or null when the SDK has no such thing. */
function capability(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const element = value.trim().match(/^<?(lab-[a-z0-9-]+)>?$/);
  if (element) return SDK_ELEMENTS.includes(element[1]!) ? element[1]! : null;
  const api = value.trim().match(/^lab\.([A-Za-z]+)(?:\.([A-Za-z]+))?/);
  if (!api || !(api[1]! in SDK_NAMESPACES)) return null;
  return `lab.${api[1]}`;
}

/** The brief in a reply, or null when it isn't one usable JSON answer. */
export function parseBrief(
  reply: string,
  templates: readonly TemplateSource[],
): Brief | null {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(reply.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const title = text(raw.title, 60);
  const plan = text(raw.plan, 160);
  if (!title || !plan) return null;
  const files = new Set(templates.map((t) => t.file));
  const file = (value: unknown) => {
    if (typeof value !== "string") return null;
    const name = value.trim().replace(/^templates\//, "");
    const withExt = name.endsWith(".html") ? name : `${name}.html`;
    return files.has(withExt) ? withExt : null;
  };
  const list = (value: unknown) => (Array.isArray(value) ? value : []);
  const capabilities = [
    ...new Set(
      list(raw.capabilities)
        .map(capability)
        .filter((c): c is string => Boolean(c)),
    ),
  ].slice(0, 16);
  const examples = [
    ...new Set(
      list(raw.examples)
        .map(file)
        .filter((f): f is string => Boolean(f)),
    ),
  ].slice(0, 3);
  const template = file(raw.template);
  const hard = raw.hard === true;
  const model = [BRIEF_HARDEST_MODEL, BRIEF_HARD_MODEL].find(
    (id) => hard && id === raw.model,
  );
  return {
    title,
    plan,
    capabilities,
    examples,
    design: text(raw.design, 1_500),
    hard,
    ...(model ? { model } : {}),
    reason: text(raw.reason, 120),
    ...(template ? { template } : {}),
  };
}

/**
 * Ask for the brief. Never throws for a failed or slow brief (the build goes on without one), only
 * when `signal` was aborted. Its usage is returned so it is counted with the build.
 */
export async function writeBrief(
  request: Extract<GenerateRequest, { mode: "create" }>,
  options: {
    chat: ChatModel;
    sources: { reference: string; templates: readonly TemplateSource[] };
    signal?: AbortSignal;
    timeoutMs?: number;
    /** The musician's own choice for the plan; without one, BRIEF_MODEL. */
    model?: string;
  },
): Promise<{ brief: Brief; usage?: GenerateUsage } | null> {
  const timeout = new AbortController();
  const timer = setTimeout(
    () => timeout.abort(),
    options.timeoutMs ?? BRIEF_TIMEOUT_MS,
  );
  const onAbort = () => timeout.abort();
  options.signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const result = await options.chat.complete({
      model: options.model ?? BRIEF_MODEL,
      effort: BRIEF_EFFORT,
      messages: buildBriefMessages(request, options.sources),
      maxTokens: BRIEF_MAX_TOKENS,
      mostUsd: BRIEF_MOST_USD,
      signal: timeout.signal,
    });
    const brief = parseBrief(result.text, options.sources.templates);
    if (!brief) return null;
    return { brief, ...(result.usage ? { usage: result.usage } : {}) };
  } catch (error) {
    if (options.signal?.aborted) throw error;
    return null;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onAbort);
  }
}

/** The brief for the writing model, at the end of its request. */
export function briefBlock(brief: Brief): string {
  return `<brief>
A plan from a first look at this request. Follow it, but where the musician's own words above say otherwise, their words win.
Tool: ${brief.title}
Plan: ${brief.plan}
${brief.design}
</brief>`;
}
