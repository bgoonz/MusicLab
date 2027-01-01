import Anthropic from "@anthropic-ai/sdk";
import {
  OpenRouterError,
  unknownUsage,
  type ChatMessage,
  type ChatModel,
  type CompletionRequest,
  type ContentPart,
} from "@practice-lab/generator";
import { apiFetch } from "@practice-lab/protocol";

/**
 * Claude straight from Anthropic, for the monthly pool of free builds only (docs/plans/ai-and-money/monthly-build-pool.md). It
 * takes and answers what the OpenRouter client does, model names and errors included, so the generator doesn't know
 * the difference.
 */

/** US dollars per million tokens. */
interface Price {
  id: string;
  input: number;
  write5m: number;
  write1h: number;
  read: number;
  output: number;
}

/**
 * The only models the pool may call, by the generator's names, with Anthropic's prices on 30 December 2026
 * (platform.claude.com/docs/en/about-claude/pricing). Anthropic reports tokens, not money, so a price that changes
 * has to change here too.
 */
const PRICES: Record<string, Price> = {
  "anthropic/claude-opus-5.5": {
    id: "claude-opus-5-5",
    input: 4,
    write5m: 5,
    write1h: 8,
    read: 0.2,
    output: 20,
  },
  "anthropic/claude-sonnet-5.5": {
    id: "claude-sonnet-5-5",
    input: 2,
    write5m: 2.5,
    write1h: 4,
    read: 0.1,
    output: 10,
  },
};

export const poolPrice = (model: string): Price | undefined => PRICES[model];

/** Anthropic answered but declined (HTTP 200): it may still have billed what it read. */
export class DeclinedError extends OpenRouterError {
  constructor(readonly costUsd: number) {
    super("The model declined this request.", 403, false, {
      code: "refusal",
      message: "The request was flagged by the provider's safety check.",
    });
  }
}

/**
 * Why Anthropic won't take any request on this key now, or null when it's about this one request. A workspace or
 * organization limit has no code of its own on a 400, only its words (platform.claude.com/docs/en/api/errors).
 */
export type PoolStop = "no_credit" | "limit" | "key";
export function poolStop(error: unknown): PoolStop | null {
  if (!(error instanceof OpenRouterError) || error instanceof DeclinedError)
    return null;
  const { status, upstream } = error;
  const said = `${upstream?.code ?? ""} ${upstream?.message ?? ""}`;
  if (status === 402 || /credit balance|billing_error/i.test(said))
    return "no_credit";
  if (/spend_limit|usage limits/i.test(said)) return "limit";
  return status === 401 || status === 403 || status === 404 ? "key" : null;
}

/** How long to wait for the first sign of an answer before calling the service down. */
const FIRST_EVENT_MS = 45_000;

const DATA_URL = /^data:(image\/(?:jpeg|png|gif|webp));base64,(.+)$/s;

function block(part: ContentPart): Anthropic.ContentBlockParam[] {
  if (part.type === "text")
    return part.text
      ? [
          {
            type: "text",
            text: part.text,
            ...(part.cache_control
              ? { cache_control: part.cache_control }
              : {}),
          },
        ]
      : [];
  const data = DATA_URL.exec(part.image_url.url);
  return [
    {
      type: "image",
      source: data
        ? {
            type: "base64",
            media_type: data[1] as "image/jpeg",
            data: data[2]!,
          }
        : { type: "url", url: part.image_url.url },
    },
  ];
}

const parts = (content: ChatMessage["content"]) =>
  (typeof content === "string"
    ? [{ type: "text" as const, text: content }]
    : content
  ).flatMap(block);

/** The request as Anthropic takes it. */
function params(
  request: CompletionRequest,
  price: Price,
): Anthropic.MessageCreateParamsStreaming {
  const system = request.messages
    .filter((m) => m.role === "system")
    .flatMap((m) => parts(m.content))
    .filter((b) => b.type === "text");
  return {
    model: price.id,
    max_tokens: request.maxTokens ?? 32_000,
    stream: true,
    ...(system.length ? { system } : {}),
    messages: request.messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: parts(m.content),
      })),
    // A summary, so something arrives while the model thinks (onActivity). With onThinking it goes to the filter that
    // decides what the person waiting may see (packages/generator/src/thinking.ts). Same price as without.
    thinking: { type: "adaptive", display: "summarized" },
    output_config: { effort: request.effort },
  };
}

interface Counts {
  input: number;
  write5m: number;
  write1h: number;
  read: number;
  output: number;
}

const costUsd = (price: Price, n: Counts) =>
  (n.input * price.input +
    n.write5m * price.write5m +
    n.write1h * price.write1h +
    n.read * price.read +
    n.output * price.output) /
  1_000_000;

/** An SDK error as the generator knows errors: its status, and whether asking again could help. */
function translated(error: unknown): OpenRouterError {
  if (error instanceof OpenRouterError) return error;
  // No answer, a stream that broke, or an error sent part-way (overloaded).
  if (!(error instanceof Anthropic.APIError) || error.status === undefined)
    return new OpenRouterError(
      "The connection to the model dropped before the reply finished.",
      undefined,
      true,
    );
  const upstream = {
    code: error.errorCode ?? error.type ?? error.status,
    ...(error.apiMessage ? { message: error.apiMessage.slice(0, 500) } : {}),
  };
  const refused = (transient?: boolean) =>
    new OpenRouterError(
      "The AI service couldn't take this request.",
      error.status,
      transient,
      upstream,
    );
  // A spending limit can come as a 429, which is otherwise worth asking again.
  return poolStop(refused()) ? refused(false) : refused();
}

export function createAnthropicModel(options: {
  apiKey: string;
  fetch?: typeof fetch;
  firstEventMs?: number;
}): ChatModel {
  const client = new Anthropic({
    apiKey: options.apiKey,
    authToken: null,
    // Never asked again by itself: a call costs money. The generator decides (completeWithRetry).
    maxRetries: 0,
    logLevel: "off",
    fetch: (url, init) =>
      apiFetch("never", url instanceof Request ? url.url : url, init, {
        fetch: options.fetch,
      }),
  });
  return {
    async complete(request) {
      const price = poolPrice(request.model);
      if (!price)
        throw new OpenRouterError(
          `The pool has no price for ${request.model}.`,
          400,
          false,
        );
      const stop = new AbortController();
      const onAbort = () => stop.abort();
      if (request.signal?.aborted) stop.abort();
      request.signal?.addEventListener("abort", onAbort, { once: true });
      const silent = setTimeout(
        onAbort,
        options.firstEventMs ?? FIRST_EVENT_MS,
      );
      const counts: Counts = {
        input: 0,
        write5m: 0,
        write1h: 0,
        read: 0,
        output: 0,
      };
      let text = "";
      let reason: Anthropic.StopReason | null = null;
      let ended = false;
      let id: string | null = null;
      let thinking: number | null = null;
      try {
        const events = await client.messages.create(params(request, price), {
          signal: stop.signal,
        });
        for await (const event of events) {
          clearTimeout(silent);
          request.onActivity?.();
          if (event.type === "message_start") {
            const { usage } = event.message;
            id = event.message.id;
            counts.input = usage.input_tokens;
            counts.read = usage.cache_read_input_tokens ?? 0;
            counts.write1h =
              usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
            counts.write5m =
              (usage.cache_creation_input_tokens ?? 0) - counts.write1h;
            counts.output = usage.output_tokens;
          } else if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            text += event.delta.text;
            request.onText?.(text.length);
          } else if (
            event.type === "content_block_delta" &&
            event.delta.type === "thinking_delta"
          ) {
            request.onThinking?.(event.delta.thinking);
          } else if (event.type === "content_block_stop") {
            // Two pieces of thinking are never one sentence.
            request.onThinking?.("\n");
          } else if (event.type === "message_delta") {
            reason = event.delta.stop_reason ?? reason;
            counts.output = event.usage.output_tokens;
            thinking =
              event.usage.output_tokens_details?.thinking_tokens ?? thinking;
          } else if (event.type === "message_stop") ended = true;
        }
      } catch (error) {
        if (request.signal?.aborted) throw aborted();
        throw translated(error);
      } finally {
        clearTimeout(silent);
        request.signal?.removeEventListener("abort", onAbort);
      }
      // The SDK ends an aborted stream quietly.
      if (request.signal?.aborted) throw aborted();
      if (!ended || !reason) throw translated(null);
      const cost = costUsd(price, counts);
      if (reason === "refusal") throw new DeclinedError(cost);
      const prompt =
        counts.input + counts.read + counts.write5m + counts.write1h;
      return {
        text,
        finishReason:
          reason === "max_tokens" || reason === "model_context_window_exceeded"
            ? "length"
            : "stop",
        usage: {
          model: request.model,
          promptTokens: prompt,
          completionTokens: counts.output,
          cachedTokens: counts.read,
          cost,
        },
        detail: {
          ...unknownUsage(),
          resolvedModel: request.model,
          provider: "Anthropic",
          generationId: id,
          promptTokens: prompt,
          completionTokens: counts.output,
          cacheReadTokens: counts.read,
          cacheWriteTokens: counts.write5m + counts.write1h,
          reasoningTokens: thinking,
          cost,
        },
      };
    },
  };
}

const aborted = () => new DOMException("Aborted", "AbortError");
