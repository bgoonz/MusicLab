import type {
  Effort,
  GenerateRequest,
  GenerateUsage,
  ModelPick,
} from "@practice-lab/protocol";
import { wholeText } from "../whole-text";
import type { ChatModel } from "./openrouter";

/**
 * "Auto" model choice (Bryan, 9 December): when the musician leaves the model open, a short call to
 * Claude Opus 5.5 at low effort reads the request and picks the model that best balances quality,
 * speed and cost; the real request then runs on that model. If the pick fails or answers with
 * anything that isn't one of the offered ids, the caller's default is used.
 */

/** The model that does the picking, and how. Kept small: a short prompt and a short answer. */
export const PICKER_MODEL = "anthropic/claude-opus-5.5";
export const PICKER_EFFORT: Effort = "low";
/** Room for the low-effort reasoning plus a one-line JSON answer. */
export const PICKER_MAX_TOKENS = 1_200;
/** Give up on the pick after this long and use the default. */
export const PICKER_TIMEOUT_MS = 20_000;
/** How much of the request text the picker sees. */
const REQUEST_CHARS = 1_500;

/** One model Auto may choose, with what the picker needs to weigh it. */
export interface AutoCandidate {
  id: string;
  name: string;
  /** Rough cost of one tool build, from our comparison or the price list. */
  cost: string;
  /** Rough time for one tool build. */
  speed: string;
  strengths: string;
}

/**
 * What Auto chooses from. Measured numbers are from our own comparison (4 tools, 30 November 2026, medium
 * effort); "est." ones are estimates from OpenRouter's prices, not measured. Keep in step with
 * apps/web/src/workshop/models/model-guide.ts.
 */
export const AUTO_CANDIDATES: AutoCandidate[] = [
  {
    id: "anthropic/claude-opus-5.5",
    name: "Claude Opus 5.5",
    cost: "about twice Sonnet's price",
    speed: "about 67 s at medium effort",
    strengths:
      "best quality; complex or polished tools, audio/timing logic, several features together, big changes",
  },
  {
    id: "anthropic/claude-sonnet-5.5",
    name: "Claude Sonnet 5.5",
    cost: "about $0.06-0.16 a tool once the prompt is cached (measured 10 December)",
    speed: "about 25-50 s (measured)",
    strengths: "near-Opus quality at half the price; good everyday choice",
  },
  {
    id: "openai/gpt-6.2-sol",
    name: "GPT-6.2 Sol",
    cost: "about $0.05 a tool",
    speed: "about 26 s",
    strengths: "fastest; small changes, quick drafts, short text tasks",
  },
  {
    id: "moonshotai/kimi-k3",
    name: "Kimi K3",
    cost: "about $0.13 a tool",
    speed: "about 40 s",
    strengths: "good-looking interfaces",
  },
  {
    id: "anthropic/claude-haiku-5.5",
    name: "Claude Haiku 5.5",
    cost: "est. $0.03 a tool",
    speed: "est. fast",
    strengths: "simple tools, quick fixes, planning and summarising",
  },
  {
    id: "deepseek/deepseek-v4.1-flash",
    name: "DeepSeek V4.1 Flash",
    cost: "about $0.01 a tool",
    speed: "about 67 s",
    strengths:
      "cheapest; fine for notes and plans, less reliable for working code",
  },
];

/**
 * What Auto may give a tool build, change or fix (Bryan, 11 December; step 1.2 of
 * docs/plans/ai-and-money/ai-build-cost-and-speed.md): Sonnet 5.5 for everyday requests, Opus 5.5 for hard ones. The plan of
 * a new tool may also name Opus 5.6 (BRIEF_HARDEST_MODEL, brief.ts). Each model
 * keeps its own prompt cache, so two models instead of six find it warm more often. Lesson notes and the
 * planner still choose among every candidate their host allows. A model picked by name is unaffected.
 */
export const TOOL_AUTO_MODELS: readonly string[] = [
  "anthropic/claude-sonnet-5.5",
  "anthropic/claude-opus-5.5",
];

/** A host's Auto options for a tool request: its candidates narrowed to TOOL_AUTO_MODELS. */
export function toolAutoOptions(
  auto: AutoOptions | undefined,
): AutoOptions | undefined {
  if (auto === false) return false;
  return {
    ...auto,
    candidates: (auto?.candidates ?? AUTO_CANDIDATES).filter((c) =>
      TOOL_AUTO_MODELS.includes(c.id),
    ),
  };
}

/** Whether a host lets Auto use this model. Without a list of its own, a host allows every one. */
export function autoMayUse(auto: AutoOptions | undefined, id: string): boolean {
  if (auto === false) return false;
  const ids = auto?.allowed ?? auto?.candidates?.map((c) => c.id);
  return !ids || ids.includes(id);
}

/** The candidates Auto may use, limited to `allowed` (for example the Worker's PAID_MODELS) when given. */
export function autoCandidates(allowed?: readonly string[]): AutoCandidate[] {
  if (!allowed) return AUTO_CANDIDATES;
  const set = new Set(allowed);
  return AUTO_CANDIDATES.filter((c) => set.has(c.id));
}

/** What the request is, in a few lines, for the picker. Never the tool's code or the pictures themselves. */
export interface AutoTask {
  kind: "build" | "change" | "fix" | "lesson" | "plan";
  /** The musician's words (the prompt, the latest planner message, or the start of a transcript). */
  text: string;
  /** Short facts such as "2 pictures", "current tool 18k characters", "3 errors". */
  facts?: string[];
}

const KIND_LABEL: Record<AutoTask["kind"], string> = {
  build:
    "Build a new music-practice tool (one HTML file with JavaScript) from this request",
  change:
    "Change an existing music-practice tool (usually short edits to its HTML file, sometimes the whole file) as asked",
  fix: "Fix errors in an existing music-practice tool",
  lesson:
    "Clean up a lesson transcript into notes and a practice plan (JSON, no code)",
  plan: "Answer a question in a practice-planner chat and propose calendar changes (JSON, no code)",
};

export function buildPickerMessages(
  task: AutoTask,
  candidates: AutoCandidate[],
) {
  const list = candidates
    .map((c) => `- ${c.id} (${c.name}): ${c.cost}, ${c.speed}; ${c.strengths}`)
    .join("\n");
  const text = wholeText(task.text.trim(), REQUEST_CHARS);
  return [
    {
      role: "system" as const,
      content:
        "You choose which AI model should do a task in Practice Lab, a music-practice app. Weigh quality, speed and cost: " +
        "pick the cheapest, fastest model that will very likely do this task well, and the strongest model only when the task needs it. " +
        "A tool that doesn't work wastes more than a better model costs.\n\n" +
        `Models:\n${list}\n\n` +
        'Answer with only a JSON object: {"model": "<one id from the list>", "reason": "<one short sentence, under 15 words, for the musician>"}',
    },
    {
      role: "user" as const,
      content: [
        `Task: ${KIND_LABEL[task.kind]}.`,
        task.facts?.length ? `Facts: ${task.facts.join("; ")}.` : "",
        `<request>\n${text || "(no text)"}\n</request>`,
      ]
        .filter(Boolean)
        .join("\n"),
    },
  ];
}

/** The pick in a reply, or null when it isn't one valid JSON answer naming an offered model. */
export function parsePick(
  reply: string,
  candidates: AutoCandidate[],
): { model: string; reason: string } | null {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(reply.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const { model, reason } = raw as { model?: unknown; reason?: unknown };
  if (typeof model !== "string" || typeof reason !== "string" || !reason.trim())
    return null;
  if (!candidates.some((c) => c.id === model)) return null;
  return { model, reason: reason.trim().replace(/\s+/g, " ").slice(0, 160) };
}

export interface PickOptions {
  chat: ChatModel;
  candidates: AutoCandidate[];
  /** Used when the pick fails: today's default for this kind of request. */
  fallback: string;
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * Ask the picker which model to use. Never throws for a failed pick (it falls back), only when
 * `signal` was aborted. The pick's usage is returned so the caller can add it to the request's
 * cost; on the Worker the call goes through the same metered chat, so it is charged with the
 * request either way.
 */
export async function pickModel(
  task: AutoTask,
  options: PickOptions,
): Promise<ModelPick & { usage?: GenerateUsage }> {
  const { candidates, fallback } = options;
  const fallbackPick = (why: string): ModelPick => ({
    model: fallback,
    reason: why,
    auto: true,
    fellBack: true,
  });
  if (candidates.length === 0)
    return fallbackPick("No models to choose from, so the default is used.");
  if (candidates.length === 1)
    return {
      model: candidates[0]!.id,
      reason: "The only model available here.",
      auto: true,
    };
  const timeout = new AbortController();
  const timer = setTimeout(
    () => timeout.abort(),
    options.timeoutMs ?? PICKER_TIMEOUT_MS,
  );
  const onAbort = () => timeout.abort();
  options.signal?.addEventListener("abort", onAbort, { once: true });
  try {
    const result = await options.chat.complete({
      model: PICKER_MODEL,
      effort: PICKER_EFFORT,
      messages: buildPickerMessages(task, candidates),
      maxTokens: PICKER_MAX_TOKENS,
      signal: timeout.signal,
    });
    const pick = parsePick(result.text, candidates);
    if (!pick)
      return {
        ...fallbackPick("Auto couldn't decide, so the default is used."),
        ...(result.usage ? { usage: result.usage } : {}),
      };
    return {
      ...pick,
      auto: true,
      ...(result.usage ? { usage: result.usage } : {}),
    };
  } catch (error) {
    if (options.signal?.aborted) throw error;
    return fallbackPick("Auto couldn't decide, so the default is used.");
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onAbort);
  }
}

/** How a host lets Auto run: which models it may pick and the default if the pick fails. `false`: never (the model is fixed). */
export type AutoOptions =
  | {
      candidates?: AutoCandidate[];
      fallback?: string;
      /**
       * Every model the host allows. A new tool's plan may name one that isn't a candidate (Opus 5.6, brief.ts),
       * which the picker for lessons and the planner is never offered.
       */
      allowed?: readonly string[];
    }
  | false;

/**
 * The model for a request: the one asked for, or, when the request leaves it to Auto, the picker's
 * choice (reported with `onPick`). The pick's usage is returned so it is counted with the request.
 */
export async function chooseModel(args: {
  autoModel?: boolean;
  model?: string;
  defaultModel: string;
  auto?: AutoOptions;
  chat: ChatModel;
  signal?: AbortSignal;
  task: () => AutoTask;
  onPick: (pick: ModelPick) => void;
}): Promise<{ model: string; usage?: GenerateUsage }> {
  if (!args.autoModel || args.auto === false)
    return { model: args.model ?? args.defaultModel };
  const { usage, ...pick } = await pickModel(args.task(), {
    chat: args.chat,
    candidates: args.auto?.candidates ?? AUTO_CANDIDATES,
    fallback: args.auto?.fallback ?? args.model ?? args.defaultModel,
    ...(args.signal ? { signal: args.signal } : {}),
  });
  args.onPick(pick);
  return { model: pick.model, ...(usage ? { usage } : {}) };
}

/** A change described at this length usually asks for several things at once. */
const LONG_CHANGE_CHARS = 600;

/**
 * Auto's model for a change or fix, or a new tool whose plan was skipped, by rule
 * (docs/proposals/ai-and-money/ai-call-savings.md): Sonnet, or Opus when it comes with a picture or a long description. Asking a model first made people wait, often longer
 * than the edit itself takes.
 */
export function pickForChange(
  request: GenerateRequest,
  candidates: readonly AutoCandidate[],
  fallback: string,
): ModelPick {
  const hard =
    !!request.images?.length ||
    (request.mode !== "repair" &&
      request.prompt.trim().length > LONG_CHANGE_CHARS);
  const wanted = hard
    ? "anthropic/claude-opus-5.5"
    : "anthropic/claude-sonnet-5.5";
  return {
    model: candidates.some((c) => c.id === wanted)
      ? wanted
      : (candidates[0]?.id ?? fallback),
    reason: hard
      ? request.mode === "create"
        ? "A detailed request: the stronger model writes it."
        : "A bigger change: the stronger model makes it."
      : request.mode === "create"
        ? "Without a plan, the quicker model writes it."
        : request.mode === "repair"
          ? "A fix to one tool: the quicker model makes it."
          : "A focused change: the quicker model makes it.",
    auto: true,
  };
}

const k = (n: number) => `${Math.round(n / 100) / 10}k`;

/** The picker's view of a tool request: the words, and a few facts about size, never the code. */
export function toolTask(request: GenerateRequest): AutoTask {
  const pictures = request.images?.length
    ? [`${request.images.length} picture(s) attached`]
    : [];
  if (request.mode === "create") {
    return {
      kind: "build",
      text: request.prompt,
      facts: [
        ...pictures,
        ...(request.lesson
          ? [`lesson notes ${k(request.lesson.length)} characters`]
          : []),
      ],
    };
  }
  const size = `current tool ${k(request.base.html.length)} characters`;
  if (request.mode === "refine")
    return { kind: "change", text: request.prompt, facts: [size, ...pictures] };
  return {
    kind: "fix",
    text: [
      request.prompt ? `Original request: ${request.prompt}` : "",
      `Errors: ${request.errors.slice(0, 3).join(" | ").slice(0, 600)}`,
    ]
      .filter(Boolean)
      .join("\n"),
    facts: [size, `${request.errors.length} error(s)`],
  };
}
