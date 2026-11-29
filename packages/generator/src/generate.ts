import type { Effort, GenerateEvent, GenerateRequest, GenerateUsage, Tool } from "@practice-lab/protocol";
import { extractToolFile, finalizeTool } from "./extract";
import type { ChatMessage, ChatModel } from "./openrouter";
import { DEFAULT_MODEL } from "./openrouter";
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
}

export interface GenerateResult {
  tool: Tool;
  summary: string;
  usage?: GenerateUsage;
}

export function addUsage(total: GenerateUsage | undefined, next: GenerateUsage | undefined): GenerateUsage | undefined {
  if (!next) return total;
  if (!total) return next;
  return {
    model: next.model,
    promptTokens: total.promptTokens + next.promptTokens,
    completionTokens: total.completionTokens + next.completionTokens,
    cachedTokens: total.cachedTokens + next.cachedTokens,
    cost: total.cost !== undefined || next.cost !== undefined ? (total.cost ?? 0) + (next.cost ?? 0) : undefined,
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
export async function generateTool(request: GenerateRequest, options: GenerateOptions): Promise<GenerateResult> {
  const emit = options.onEvent ?? (() => {});
  const model = request.model ?? options.defaultModel ?? DEFAULT_MODEL;
  const effort = request.effort ?? options.defaultEffort ?? "medium";
  const maxAttempts = options.maxAttempts ?? 2;
  const base = request.mode === "create" ? undefined : request.base;
  const messages: ChatMessage[] = buildMessages(options.sources, request);
  let usage: GenerateUsage | undefined;
  let lastProblems: string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    emit({ type: "status", message: attempt === 1 ? STATUS[request.mode] : "Fixing problems in the generated file…" });
    const result = await options.chat.complete({
      model,
      effort,
      messages,
      signal: options.signal,
      onText: (chars) => emit({ type: "progress", chars }),
    });
    usage = addUsage(usage, result.usage);

    if (result.finishReason === "length") {
      throw new GenerationError("The model ran out of output space before finishing the tool. Try a lower effort or a simpler request.");
    }
    const extracted = extractToolFile(result.text);
    const finalized = extracted
      ? finalizeTool(extracted.file, base)
      : { ok: false as const, problems: ["The reply did not contain a tool file. Reply with the complete file in one ```html block."] };

    if (finalized.ok) return { tool: finalized.tool, summary: extracted?.summary ?? "", usage };

    lastProblems = finalized.problems;
    messages.push(
      { role: "assistant", content: result.text || "(empty reply)" },
      {
        role: "user",
        content: `The file you returned can't be used yet:\n${lastProblems.map((p) => `- ${p}`).join("\n")}\n\nReturn the complete corrected file in one \`\`\`html block.`,
      },
    );
  }
  throw new GenerationError(`The model's tool still had problems after ${maxAttempts} attempts: ${lastProblems.join(" ")}`);
}
