import {
  RETRY_POLICIES,
  pause,
  serializeToolFile,
  withRetry,
  type Effort,
  type GenerateEvent,
  type GenerateRequest,
  type GenerateUsage,
  type ModelPick,
  type RunCost,
  type Tool,
} from "@practice-lab/protocol";
import { applyEdits, EDIT_FORMAT, EDITS_ENABLED, parseEdits } from "./edits";
import { runtimeErrorKinds, type RuntimeErrorKind } from "./error-kinds";
import { extractToolFile, finalizeTool, type ProblemKind } from "./checks/extract";
import type {
  CallUsage,
  ChatMessage,
  ChatModel,
  CompletionRequest,
  CompletionResult,
} from "./models/openrouter";
import {
  DEFAULT_MODEL,
  OpenRouterError,
  progressCallbacks,
  unknownUsage,
} from "./models/openrouter";
import {
  autoMayUse,
  chooseModel,
  toolAutoOptions,
  toolTask,
  type AutoOptions,
  pickForChange,
} from "./models/pick-model";
import {
  BRIEF_ENABLED,
  BRIEF_EVERYDAY_MODEL,
  BRIEF_HARD_MODEL,
  BRIEF_HARDEST_MODEL,
  briefSummary,
  writeBrief,
  type Brief,
} from "./brief";
import {
  buildMessages,
  pickedExamplesFor,
  type BuildHints,
  type GeneratorSources,
} from "./prompt/prompt";
import { leanSelection } from "./prompt/lean-prompt";
import { createThinkingFilter } from "./thinking";
import {
  describeUnknown,
  referenceFor,
  SDK_NAME_CHECK,
  unknownSdkNames,
} from "./checks/sdk-check";
import {
  buildSessionId,
  DEFAULT_PROMPT_VARIANT,
  examplesFor,
  promptVersion,
  type PromptVariant,
  type PromptVersion,
  isLean,
} from "./prompt/prompt-variants";

export class GenerationError extends Error {
  override name = "GenerationError";
}

export interface GenerateOptions {
  chat: ChatModel;
  sources: GeneratorSources;
  defaultModel?: string;
  defaultEffort?: Effort;
  onEvent?: (event: GenerateEvent) => void;
  signal?: AbortSignal;
  /** Model calls per request, counting retries for files that fail validation. */
  maxAttempts?: number;
  /**
   * Tries again after a transient error (provider overloaded or down, rate limited, a dropped
   * connection) before giving up, per call. Default 2. These don't count against `maxAttempts`.
   */
  transientRetries?: number;
  /** Asked once, after the retries, when the chosen model's service keeps failing. */
  fallbackModel?: string;
  /** Waits between retries; tests pass one that doesn't. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  /**
   * What "Auto" (request.autoModel) may pick from, or false to ignore it. Default: every Auto candidate.
   * Tool requests narrow it to TOOL_AUTO_MODELS (pick-model.ts).
   */
  auto?: AutoOptions;
  /** Which examples the system prompt carries (prompt-variants.ts). Default "full", today's prompt. */
  promptVariant?: PromptVariant;
  /**
   * Plan a new tool with a brief before writing it (brief.ts). Default BRIEF_ENABLED (off). On Auto it
   * takes the place of the model pick.
   */
  brief?: boolean;
  /**
   * Send what the model is thinking as `thinking` events, once thinking.ts has let a sentence through. Off unless a
   * host turns it on: then the model's thinking isn't asked for either.
   */
  thinking?: boolean;
  /** How long the brief may take (BRIEF_TIMEOUT_MS); tests pass a short one. */
  briefTimeoutMs?: number;
  /**
   * Changes, fixes and corrections answer with edits instead of whole files (edits.ts). Default
   * EDITS_ENABLED (off).
   */
  edits?: boolean;
  /**
   * Check every lab.* name and <lab-*> element against the SDK before accepting a tool (sdk-check.ts).
   * Default SDK_NAME_CHECK (on). An unknown name costs one correction call; on the last attempt the tool
   * is accepted anyway, as it would have been without the check.
   */
  nameCheck?: boolean;
  /**
   * Called once per model call when its record is complete (after validation for a call that
   * answered), failed calls included. For measurement; it never changes what the build does.
   */
  onAttempt?: (attempt: AttemptRecord) => void;
  /**
   * Called with each answer that couldn't be used yet (its text and what's wrong with it), before
   * asking for a correction. The Worker keeps the last one when a paid build runs out of credits,
   * so the build can carry on from it (`resumeFrom`) instead of starting again.
   */
  onDraft?: (draft: BuildDraft) => void;
  /**
   * Carry on from a draft an earlier request left: the conversation picks up at the correction
   * step (one call, on `draft.model` with Auto off), so only the remaining work is paid for.
   */
  resumeFrom?: BuildDraft;
}

/** An answer that couldn't be used yet, and why: the progress a stopped build keeps. */
export interface BuildDraft {
  /** The model's reply, as sent back to it in the correction. */
  text: string;
  problems: string[];
  /** The model that wrote it. */
  model: string;
}

/**
 * Why a model call was made. `picker`: Auto choosing a model. `first`: the build or change itself.
 * `repair`: the first call of a repair request (a tool that failed in the sandbox). `correction`:
 * asking again after an unusable or cut-off file. `retry`: the same call again after a transient
 * error (with `fallback` set when it went to the backup model).
 */
export type AttemptRole =
  | "picker"
  | "brief"
  | "first"
  | "retry"
  | "correction"
  | "repair";

/**
 * One model call within a request, for measuring spend per build (Investigation 07). Counts the
 * provider didn't report are null, never 0. Holds no request text, pictures or generated code.
 */
export interface AttemptRecord {
  /** Order of the call within the request, from 1. */
  seq: number;
  role: AttemptRole;
  /** Which validation attempt it belongs to (1 = first answer); null for the picker. */
  attempt: number | null;
  /** The model asked for. `usage.resolvedModel` is the one that answered, when reported. */
  configuredModel: string;
  fallback: boolean;
  effort: Effort;
  /**
   * `valid`, `invalid` or `truncated` for a build call that answered (`answered` for the picker);
   * `transient-error`, `error` or `aborted` for one that threw.
   */
  outcome:
    | "answered"
    | "valid"
    | "invalid"
    | "truncated"
    | "transient-error"
    | "error"
    | "aborted";
  finishReason: string | null;
  durationMs: number;
  usage: CallUsage;
  /** What was wrong with this call's answer, as labels (a valid answer kept with unknown names too). */
  problems?: ProblemKind[];
  /** A repair's first call: what kind of errors the tool reported when it ran. Labels only. */
  errorKinds?: RuntimeErrorKind[];
  /** How the answer came: as edits to apply, or as a whole file. */
  format?: "edits" | "file";
}

/** A call's full usage, from `detail` when the chat model gives it, else from `usage`. */
export function callUsageOf(result: CompletionResult): CallUsage {
  if (result.detail) return result.detail;
  const u = result.usage;
  if (!u) return unknownUsage();
  return {
    ...unknownUsage(),
    resolvedModel: u.model || null,
    promptTokens: u.promptTokens,
    completionTokens: u.completionTokens,
    cacheReadTokens: u.cachedTokens,
    cost: u.cost ?? null,
  };
}

/** The wait before the backup model is asked, once the chosen one's tries have run out. */
export const FALLBACK_WAIT_MS = 8_000;

export function isTransient(error: unknown) {
  return error instanceof OpenRouterError && error.transient;
}

/**
 * Whether another model could still answer after this error: its service is down, or it was refused for this
 * account (no endpoint within a key's data rules, say). Not a bad key, no credit, a spending limit or a content
 * check: those would refuse the other model too.
 */
function modelUnavailable(error: unknown) {
  if (isTransient(error)) return true;
  if (!(error instanceof OpenRouterError) || error.status === undefined)
    return false;
  if (error.status === 401 || error.status === 402) return false;
  return !(
    error.status === 403 &&
    (error.upstream?.reasons?.length ||
      /limit|credit|flagged|moderat|content (policy|filter)|violat/i.test(
        error.upstream?.message ?? error.message,
      ))
  );
}

/**
 * One model call that survives a provider hiccup: a transient error is retried as the "model" policy
 * says, then tried once on the fallback model; any other error (a bad key, no credit, a cost limit) is
 * thrown at once. Usage is that of the call that answered.
 */
export async function completeWithRetry(
  chat: ChatModel,
  request: CompletionRequest,
  options: {
    retries?: number;
    fallbackModel?: string;
    sleep?: GenerateOptions["sleep"];
    /** Before each retry; `fallback` when this one goes to the backup model. */
    onRetry?: (message: string, info: { fallback: boolean }) => void;
  },
): Promise<CompletionResult & { model: string }> {
  const policy = RETRY_POLICIES.model;
  const ask = async (model: string) => ({
    ...(await chat.complete({ ...request, model })),
    model,
  });
  try {
    return await withRetry(
      { ...policy, waitsMs: policy.waitsMs.slice(0, options.retries) },
      () => ask(request.model),
      {
        signal: request.signal,
        temporary: isTransient,
        ...(options.sleep ? { sleep: options.sleep } : {}),
        onRetry: () =>
          options.onRetry?.("The model service hiccuped; trying again…", {
            fallback: false,
          }),
      },
    );
  } catch (error) {
    const { fallbackModel } = options;
    if (
      !fallbackModel ||
      fallbackModel === request.model ||
      !isTransient(error) ||
      request.signal?.aborted
    )
      throw error;
    options.onRetry?.(
      "The model service is having trouble; trying a backup model…",
      { fallback: true },
    );
    await (options.sleep ?? pause)(FALLBACK_WAIT_MS, request.signal);
    return ask(fallbackModel);
  }
}

/**
 * One model call for a short answer (help, the planner, lesson notes, the publish check). Asked again only
 * when the service turned it away before it began (overloaded, rate limited), which costs nothing; a call
 * that broke off part-way may have been paid for, so the person decides about that one. `once` where nobody
 * can cancel and the answer can be done without.
 */
export function completeUnlessRefused(
  chat: ChatModel,
  request: CompletionRequest,
  {
    policy = "model",
    sleep,
  }: { policy?: "model" | "once"; sleep?: GenerateOptions["sleep"] } = {},
): Promise<CompletionResult> {
  return withRetry(policy, () => chat.complete(request), {
    signal: request.signal,
    temporary: (error) =>
      isTransient(error) && (error as OpenRouterError).status !== undefined,
    ...(sleep ? { sleep } : {}),
  });
}

export interface GenerateResult {
  tool: Tool;
  summary: string;
  usage?: GenerateUsage;
  /** The model the request ran on (Auto's pick, when it chose). */
  model?: string;
  /** Every model call the request made, in order (AttemptRecord). */
  attempts?: AttemptRecord[];
  /** The system prompt it was sent, by hash and size; absent if hashing isn't available. */
  prompt?: PromptVersion;
  /** What it cost the musician, from the Worker after settling (hosted builds only). */
  cost?: RunCost;
}

/**
 * The model's unusable reply and the request to correct it. `reference`: the parts of the SDK reference
 * that cover names it made up (the SDK-name check), so it can see what exists. `edits`: the fix may come
 * as edits to the file it returned (step 4) instead of the whole file again.
 */
function correctionMessages(
  text: string,
  problems: string[],
  reference?: string,
  edits = false,
): ChatMessage[] {
  const excerpt = reference
    ? `\n\nThe SDK reference for these:\n<sdk_reference_excerpt>\n${reference}\n</sdk_reference_excerpt>`
    : "";
  const ask = edits
    ? `Fix them with edits to the file you returned rather than the whole file. ${EDIT_FORMAT}`
    : "Return the complete corrected file in one ```html block.";
  return [
    { role: "assistant", content: text || "(empty reply)" },
    {
      role: "user",
      content: `The file you returned can't be used yet:\n${problems.map((p) => `- ${p}`).join("\n")}${excerpt}\n\n${ask}`,
    },
  ];
}

export function addUsage(
  total: GenerateUsage | undefined,
  next: GenerateUsage | undefined,
): GenerateUsage | undefined {
  if (!next) return total;
  if (!total) return next;
  // Every model that contributed, in order (the picker's, a fallback's), not just the last one.
  const models = total.model.split(" + ");
  return {
    model: models.includes(next.model)
      ? total.model
      : [...models, next.model].join(" + "),
    promptTokens: total.promptTokens + next.promptTokens,
    completionTokens: total.completionTokens + next.completionTokens,
    cachedTokens: total.cachedTokens + next.cachedTokens,
    cost:
      total.cost !== undefined || next.cost !== undefined
        ? (total.cost ?? 0) + (next.cost ?? 0)
        : undefined,
  };
}

/** The system prompt's version, or undefined where Web Crypto is missing (it never blocks a build). */
async function versionOf(
  messages: ChatMessage[],
  variant: PromptVariant,
  sources: GeneratorSources,
): Promise<PromptVersion | undefined> {
  const content = messages[0]?.content;
  const text =
    typeof content === "string"
      ? content
      : content?.[0]?.type === "text"
        ? content[0].text
        : "";
  try {
    return await promptVersion(
      text,
      variant,
      examplesFor(sources.templates, variant, sources.examples).map(
        (t) => t.file,
      ),
    );
  } catch {
    return undefined;
  }
}

const STATUS: Record<GenerateRequest["mode"], string> = {
  create: "Designing your tool…",
  refine: "Updating the tool…",
  repair: "Fixing the error…",
};

/**
 * Ask the model for a tool and check what comes back. A file that can't be used is sent back
 * with the exact problems, up to `maxAttempts` model calls in total.
 */
export async function generateTool(
  request: GenerateRequest,
  options: GenerateOptions,
): Promise<GenerateResult> {
  const emit = options.onEvent ?? (() => {});
  const effort = request.effort ?? options.defaultEffort ?? "medium";
  const maxAttempts = options.maxAttempts ?? 2;
  const base = request.mode === "create" ? undefined : request.base;
  const variant =
    request.promptSize === "short"
      ? "lean-v2"
      : (options.promptVariant ?? DEFAULT_PROMPT_VARIANT);
  const attempts: AttemptRecord[] = [];
  const report = (record: AttemptRecord) => options.onAttempt?.(record);
  const nameCheck = options.nameCheck ?? SDK_NAME_CHECK;
  // What kind of errors sent a tool back for a fix (labels only), kept on the repair's first call.
  const errorKinds =
    request.mode === "repair" ? runtimeErrorKinds(request.errors) : undefined;
  // Who the next call is for; set before each call (and by completeWithRetry's onRetry).
  let role: AttemptRole = "picker";
  let attemptNo: number | null = null;
  let fallback = false;
  // Only the calls that write the tool: the pick and the plan take seconds, and think about models and parts.
  const thinking = options.thinking
    ? createThinkingFilter({
        own: [
          ...("prompt" in request ? [request.prompt ?? ""] : []),
          ...("lesson" in request ? [request.lesson ?? ""] : []),
        ],
        onThought: (thought) => emit({ type: "thinking", ...thought }),
      })
    : undefined;
  const heard = (call: CompletionRequest) => {
    if (!thinking || role === "picker" || role === "brief") return { call };
    const listener = thinking.listen(call.messages);
    return {
      call: {
        ...call,
        onThinking: listener.add,
        onText: (chars: number) => {
          listener.end();
          call.onText?.(chars);
        },
      },
      end: listener.end,
    };
  };
  const recorded: ChatModel = {
    async complete(call) {
      const started = Date.now();
      const record: AttemptRecord = {
        seq: attempts.length + 1,
        role,
        attempt: attemptNo,
        configuredModel: call.model,
        fallback,
        effort: call.effort,
        outcome: "answered",
        finishReason: null,
        durationMs: 0,
        usage: unknownUsage(),
        ...(role === "repair" && errorKinds ? { errorKinds } : {}),
      };
      attempts.push(record);
      const { call: asked, end } = heard(call);
      try {
        const result = await options.chat.complete(asked);
        end?.();
        record.durationMs = Date.now() - started;
        record.finishReason = result.finishReason;
        record.usage = callUsageOf(result);
        if (record.role === "picker" || record.role === "brief") report(record);
        return result;
      } catch (error) {
        record.durationMs = Date.now() - started;
        record.outcome = call.signal?.aborted
          ? "aborted"
          : isTransient(error)
            ? "transient-error"
            : "error";
        report(record);
        throw error;
      }
    },
  };
  const resume = options.resumeFrom;
  const auto = toolAutoOptions(options.auto);
  const autoApplies = Boolean(request.autoModel) && auto !== false && !resume;
  let usage: GenerateUsage | undefined;

  // The brief (brief.ts, step 3): a new tool's plan before it is written, in place of Auto's pick.
  let brief: Brief | null = null;
  const briefed =
    request.mode === "create" &&
    request.plan !== "skip" &&
    !resume &&
    (options.brief ?? BRIEF_ENABLED);
  if (briefed) {
    emit({ type: "status", message: "Planning your tool…" });
    role = "brief";
    const answer = await writeBrief(request, {
      chat: recorded,
      sources: options.sources,
      ...(request.planModel ? { model: request.planModel } : {}),
      ...(options.signal ? { signal: options.signal } : {}),
      ...(options.briefTimeoutMs ? { timeoutMs: options.briefTimeoutMs } : {}),
    });
    const answered = attempts.filter((a) => a.role === "brief").at(-1);
    if (answer) {
      brief = answer.brief;
      usage = addUsage(usage, answer.usage);
      if (answered) answered.outcome = "valid";
      emit({ type: "brief", brief: briefSummary(brief) });
    } else if (answered?.outcome === "answered") answered.outcome = "invalid";
  }

  let model: string;
  const fallbackModel =
    (auto ? auto.fallback : undefined) ??
    request.model ??
    options.defaultModel ??
    DEFAULT_MODEL;
  if (briefed && autoApplies) {
    // The brief chooses: the Opus it names for a hard build, Sonnet for an everyday one (among what Auto
    // may use here); without a brief, the default, with no second wait for a pick.
    const allowed = (auto ? auto.candidates : undefined) ?? [];
    const wanted = brief?.hard
      ? [brief.model ?? BRIEF_HARD_MODEL, BRIEF_HARD_MODEL]
      : [BRIEF_EVERYDAY_MODEL];
    const pick: ModelPick = brief
      ? {
          model:
            wanted.find((id) => autoMayUse(options.auto, id)) ??
            allowed[0]?.id ??
            fallbackModel,
          reason:
            brief.reason ||
            (brief.hard
              ? "Several parts working together: the stronger model writes it."
              : "A focused tool: the quicker model writes it."),
          auto: true,
        }
      : {
          model: fallbackModel,
          reason: "The plan took too long, so the default model writes it.",
          auto: true,
          fellBack: true,
        };
    emit({ type: "model", pick });
    model = pick.model;
  } else if (
    autoApplies &&
    (request.mode !== "create" || request.plan === "skip")
  ) {
    const pick = pickForChange(
      request,
      (auto ? auto.candidates : undefined) ?? [],
      fallbackModel,
    );
    emit({ type: "model", pick });
    model = pick.model;
  } else {
    if (autoApplies) emit({ type: "status", message: "Choosing a model…" });
    role = "picker";
    const chosen = await chooseModel({
      autoModel: resume ? false : request.autoModel,
      model: resume ? resume.model : request.model,
      defaultModel: options.defaultModel ?? DEFAULT_MODEL,
      auto,
      chat: recorded,
      signal: options.signal,
      task: () => toolTask(request),
      onPick: (pick) => emit({ type: "model", pick }),
    });
    model = chosen.model;
    usage = addUsage(usage, chosen.usage);
  }

  // Who writes a new tool on Auto instead of Opus 5.6 when that can't be used (a resumed build too).
  let standIn =
    request.mode === "create" &&
    request.autoModel &&
    model === BRIEF_HARDEST_MODEL &&
    autoMayUse(options.auto, BRIEF_HARD_MODEL)
      ? BRIEF_HARD_MODEL
      : undefined;

  // Edits instead of whole files (edits.ts): what the next answer's edits apply to, when it may
  // answer with edits. A change or fix starts from the tool as the model sees it.
  const editsOn = options.edits ?? EDITS_ENABLED;
  let editBase: string | undefined =
    editsOn && request.mode !== "create" && !resume
      ? serializeToolFile(request.base)
      : undefined;

  // The request itself, now that the brief (if any) says what it needs.
  const hints: BuildHints | undefined =
    brief || editBase !== undefined
      ? {
          ...(brief
            ? {
                capabilities: brief.capabilities,
                examples: brief.examples,
                brief,
              }
            : {}),
          ...(editBase !== undefined ? { edits: true } : {}),
        }
      : undefined;
  const messages: ChatMessage[] = buildMessages(
    options.sources,
    request,
    variant,
    hints,
  );
  const picked = pickedExamplesFor(options.sources, request, variant, hints);
  const sections = isLean(variant)
    ? leanSelection(options.sources, request, hints).sections.map(
        (s) => s.heading,
      )
    : [];
  const version = await versionOf(messages, variant, options.sources);
  const prompt = version
    ? {
        ...version,
        ...(picked.length ? { picked: picked.map((t) => t.file) } : {}),
        ...(sections.length ? { sections } : {}),
      }
    : version;
  // Keeps every build sent this prompt on the provider that holds its cache (step 1.1).
  const sessionId = buildSessionId(version, variant);
  let lastProblems: string[] = [];
  let firstAttempt = 1;
  // A tool that was usable except for made-up SDK names: what this request returned before the
  // name check, so a correction that goes wrong never leaves the musician with less.
  let kept: { tool: Tool; summary: string } | undefined;
  const finish = (tool: Tool, summary: string): GenerateResult => ({
    tool,
    summary,
    usage,
    model,
    attempts,
    ...(prompt ? { prompt } : {}),
  });
  if (resume) {
    // Picks up where the stopped request was: its draft and the correction it was about to ask for.
    lastProblems = resume.problems;
    messages.push(...correctionMessages(resume.text, resume.problems));
    firstAttempt = Math.min(2, maxAttempts);
  }

  for (let attempt = firstAttempt; attempt <= maxAttempts; attempt++) {
    emit({
      type: "status",
      message:
        attempt === 1
          ? STATUS[request.mode]
          : "Fixing problems in the generated file…",
    });
    role =
      attempt > 1
        ? "correction"
        : request.mode === "repair"
          ? "repair"
          : "first";
    attemptNo = attempt;
    fallback = false;
    let result: Awaited<ReturnType<typeof completeWithRetry>>;
    // With a stand-in waiting, the first model gets one try: no waits, and at most one dropped call.
    const ask = () =>
      completeWithRetry(
        recorded,
        {
          model,
          effort,
          messages,
          sessionId,
          signal: options.signal,
          ...progressCallbacks((chars) => emit({ type: "progress", chars })),
        },
        {
          retries: standIn ? 0 : options.transientRetries,
          fallbackModel: standIn ? undefined : options.fallbackModel,
          sleep: options.sleep,
          onRetry: (message, info) => {
            role = "retry";
            fallback = info.fallback;
            emit({ type: "status", message });
          },
        },
      );
    try {
      try {
        result = await ask();
      } catch (error) {
        if (!standIn || options.signal?.aborted || !modelUnavailable(error))
          throw error;
        model = standIn;
        standIn = undefined;
        role = "retry";
        fallback = true;
        emit({
          type: "model",
          pick: {
            model,
            reason: "Opus 5.6 wasn't available, so Opus 5.5 writes it.",
            auto: true,
          },
        });
        result = await ask();
      }
    } catch (error) {
      // The correction of made-up names failed: hand over the tool as it was.
      if (kept && !options.signal?.aborted)
        return finish(kept.tool, kept.summary);
      throw error;
    }
    if (briefed && autoApplies && result.model !== model) {
      // The host's backup model answered: the name shown is the one that wrote it.
      model = result.model;
      emit({
        type: "model",
        pick: {
          model,
          reason: "The first choice wasn't available, so this one writes it.",
          auto: true,
        },
      });
    }
    usage = addUsage(usage, result.usage);
    const answered = attempts.at(-1)!;

    if (result.finishReason === "length") {
      answered.outcome = "truncated";
      answered.problems = ["truncated"];
      report(answered);
      if (kept) return finish(kept.tool, kept.summary);
      // Cut off at the output limit: ask once more for a tighter file, without sending the long
      // reply back (that would only cost more and leave less room).
      if (attempt === maxAttempts) {
        throw new GenerationError(
          "The model ran out of output space before finishing the tool. Try a lower effort or a simpler request.",
        );
      }
      lastProblems = [
        "The reply was cut off at the output limit before the file was finished.",
      ];
      messages.push(
        {
          role: "assistant",
          content:
            "(The reply was cut off at the output limit and is not repeated here.)",
        },
        {
          role: "user",
          content:
            "Your reply was too long and was cut off before the file was complete. Return the complete tool again in one ```html block, written more compactly: one short sentence before it, no comments, shorter CSS, and markup built in loops rather than repeated.",
        },
      );
      continue;
    }
    // An answer in edits is applied, strictly, to the file it was written against; anything else is
    // read as a whole file, as always.
    const edited = editBase !== undefined ? parseEdits(result.text) : null;
    let extracted: { file: string; summary: string } | null = null;
    let editProblem: string | null = null;
    if (edited) {
      answered.format = "edits";
      const applied = edited.complete
        ? applyEdits(editBase!, edited.blocks)
        : {
            ok: false as const,
            problem: "The edits were cut off before the last one ended.",
          };
      if (applied.ok)
        extracted = { file: applied.text, summary: edited.summary };
      else editProblem = applied.problem;
    } else {
      extracted = extractToolFile(result.text);
      if (extracted) answered.format = "file";
    }
    // Edits that failed, or an edited file that fails a check, are followed by a whole file (once).
    // A whole file that fails a check may be fixed with edits to it.
    editBase = editsOn && !edited && extracted ? extracted.file : undefined;
    const finalized = extracted
      ? finalizeTool(extracted.file, base)
      : editProblem
        ? {
            ok: false as const,
            problems: [
              `${editProblem} Nothing was changed. Return the whole changed file in one \`\`\`html block instead.`,
            ],
            kinds: ["edit-failed" as const],
          }
        : {
            ok: false as const,
            problems: [
              "The reply did not contain a tool file. Reply with the complete file in one ```html block.",
            ],
            kinds: ["no-file" as const],
          };
    // Made-up lab.* names and <lab-*> elements (sdk-check.ts), checked in the same pass so one
    // correction fixes everything.
    const unknown =
      extracted && nameCheck
        ? unknownSdkNames(finalized.ok ? finalized.tool.html : extracted.file)
        : [];
    const summary = extracted?.summary ?? "";

    if (finalized.ok && (!unknown.length || attempt === maxAttempts)) {
      answered.outcome = "valid";
      // On the last attempt the tool is accepted as it would have been without the check.
      if (unknown.length) answered.problems = ["unknown-sdk-name"];
      report(answered);
      return finish(finalized.tool, summary);
    }
    if (finalized.ok) kept = { tool: finalized.tool, summary };

    answered.outcome = "invalid";
    answered.problems = [
      ...(finalized.ok ? [] : finalized.kinds),
      ...(unknown.length ? (["unknown-sdk-name"] as const) : []),
    ];
    report(answered);
    lastProblems = [
      ...(finalized.ok ? [] : finalized.problems),
      ...unknown.map(describeUnknown),
    ];
    options.onDraft?.({ text: result.text, problems: lastProblems, model });
    messages.push(
      ...correctionMessages(
        result.text,
        lastProblems,
        unknown.length
          ? referenceFor(options.sources.reference, unknown)
          : undefined,
        editBase !== undefined,
      ),
    );
  }
  if (kept) return finish(kept.tool, kept.summary);
  throw new GenerationError(
    `The model's tool still had problems after ${maxAttempts} attempts: ${lastProblems.join(" ")}`,
  );
}
