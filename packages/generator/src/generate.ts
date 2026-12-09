import type {
  Effort,
  GenerateEvent,
  GenerateRequest,
  GenerateUsage,
  Tool,
} from "@practice-lab/protocol";
import { extractToolFile, finalizeTool } from "./extract";
import type {
  ChatMessage,
  ChatModel,
  CompletionRequest,
  CompletionResult,
} from "./openrouter";
import {
  DEFAULT_MODEL,
  OpenRouterError,
  progressCallbacks,
} from "./openrouter";
import { chooseModel, toolTask, type AutoOptions } from "./pick-model";
import { buildMessages, type GeneratorSources } from "./prompt";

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
  /** What "Auto" (request.autoModel) may pick from, or false to ignore it. Default: every Auto candidate. */
  auto?: AutoOptions;
}

/** How long to wait before each retry of a transient error. */
export const RETRY_DELAYS_MS = [1_500, 4_000, 8_000];

function defaultSleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted)
      return reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

export function isTransient(error: unknown) {
  return error instanceof OpenRouterError && error.transient;
}

/**
 * One model call that survives a provider hiccup: a transient error is retried after a pause, then
 * tried once on the fallback model; any other error (a bad key, no credit, a cost limit) is thrown
 * at once. Usage is that of the call that answered.
 */
export async function completeWithRetry(
  chat: ChatModel,
  request: CompletionRequest,
  options: {
    retries?: number;
    fallbackModel?: string;
    sleep?: GenerateOptions["sleep"];
    onRetry?: (message: string) => void;
  },
): Promise<CompletionResult & { model: string }> {
  const retries = options.retries ?? 2;
  const sleep = options.sleep ?? defaultSleep;
  const models = [...(Array(retries + 1).fill(request.model) as string[])];
  if (options.fallbackModel && options.fallbackModel !== request.model)
    models.push(options.fallbackModel);
  let lastError: unknown;
  for (let i = 0; i < models.length; i++) {
    const model = models[i]!;
    if (i > 0) {
      options.onRetry?.(
        model !== request.model
          ? "The model service is having trouble; trying a backup model…"
          : "The model service hiccuped; trying again…",
      );
      await sleep(
        RETRY_DELAYS_MS[Math.min(i - 1, RETRY_DELAYS_MS.length - 1)]!,
        request.signal,
      );
    }
    try {
      return { ...(await chat.complete({ ...request, model })), model };
    } catch (error) {
      if (!isTransient(error) || request.signal?.aborted) throw error;
      lastError = error;
    }
  }
  throw lastError;
}

export interface GenerateResult {
  tool: Tool;
  summary: string;
  usage?: GenerateUsage;
  /** The model the request ran on (Auto's pick, when it chose). */
  model?: string;
}

export function addUsage(
  total: GenerateUsage | undefined,
  next: GenerateUsage | undefined,
): GenerateUsage | undefined {
  if (!next) return total;
  if (!total) return next;
  return {
    model: next.model,
    promptTokens: total.promptTokens + next.promptTokens,
    completionTokens: total.completionTokens + next.completionTokens,
    cachedTokens: total.cachedTokens + next.cachedTokens,
    cost:
      total.cost !== undefined || next.cost !== undefined
        ? (total.cost ?? 0) + (next.cost ?? 0)
        : undefined,
  };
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
  const messages: ChatMessage[] = buildMessages(options.sources, request);
  if (request.autoModel && options.auto !== false)
    emit({ type: "status", message: "Choosing a model…" });
  const chosen = await chooseModel({
    autoModel: request.autoModel,
    model: request.model,
    defaultModel: options.defaultModel ?? DEFAULT_MODEL,
    auto: options.auto,
    chat: options.chat,
    signal: options.signal,
    task: () => toolTask(request),
    onPick: (pick) => emit({ type: "model", pick }),
  });
  const model = chosen.model;
  let usage: GenerateUsage | undefined = chosen.usage;
  let lastProblems: string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    emit({
      type: "status",
      message:
        attempt === 1
          ? STATUS[request.mode]
          : "Fixing problems in the generated file…",
    });
    const result = await completeWithRetry(
      options.chat,
      {
        model,
        effort,
        messages,
        signal: options.signal,
        ...progressCallbacks((chars) => emit({ type: "progress", chars })),
      },
      {
        retries: options.transientRetries,
        fallbackModel: options.fallbackModel,
        sleep: options.sleep,
        onRetry: (message) => emit({ type: "status", message }),
      },
    );
    usage = addUsage(usage, result.usage);

    if (result.finishReason === "length") {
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
    const extracted = extractToolFile(result.text);
    const finalized = extracted
      ? finalizeTool(extracted.file, base)
      : {
          ok: false as const,
          problems: [
            "The reply did not contain a tool file. Reply with the complete file in one ```html block.",
          ],
        };

    if (finalized.ok)
      return {
        tool: finalized.tool,
        summary: extracted?.summary ?? "",
        usage,
        model,
      };

    lastProblems = finalized.problems;
    messages.push(
      { role: "assistant", content: result.text || "(empty reply)" },
      {
        role: "user",
        content: `The file you returned can't be used yet:\n${lastProblems.map((p) => `- ${p}`).join("\n")}\n\nReturn the complete corrected file in one \`\`\`html block.`,
      },
    );
  }
  throw new GenerationError(
    `The model's tool still had problems after ${maxAttempts} attempts: ${lastProblems.join(" ")}`,
  );
}
