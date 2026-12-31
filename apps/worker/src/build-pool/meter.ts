import {
  OpenRouterError,
  type ChatMessage,
  type ChatModel,
} from "@practice-lab/generator";
import { DeclinedError, poolPrice } from "./anthropic";

/**
 * Keeps one pool run inside the money it reserved. Before each call it works out the most the call could cost; what
 * doesn't fit isn't sent. Afterwards it counts the real cost, or that most when Anthropic never said.
 */

/** The run's money can't cover another call. Nothing was sent. */
export class PoolLimitError extends Error {
  override name = "PoolLimitError";
}

/** Output one call may write. A tool takes 5,000 to 12,000 tokens, thinking included. */
export const POOL_MAX_TOKENS = 32_000;
/** Not worth starting a tool with less than this. */
const LEAST_TOKENS = 8_000;
/** A 1.15-megapixel picture is about 1,600 tokens; the app sends smaller ones, 5,000 leaves room. */
const IMAGE_TOKENS = 5_000;
const bytes = new TextEncoder();

/**
 * More tokens than the request can be. The instructions are our own English and code, 3 to 4 characters a token, so
 * half their bytes is safe; what a person sends counts one token a byte, which no text can pass.
 */
export function mostTokens(messages: readonly ChatMessage[]): number {
  let tokens = 1_000;
  for (const { role, content } of messages) {
    const parts =
      typeof content === "string"
        ? [{ type: "text" as const, text: content }]
        : content;
    for (const part of parts)
      tokens +=
        part.type === "text"
          ? bytes.encode(part.text).length / (role === "system" ? 2 : 1)
          : IMAGE_TOKENS;
  }
  return Math.ceil(tokens);
}

const longCache = (messages: readonly ChatMessage[]) =>
  messages.some(
    ({ content }) =>
      typeof content !== "string" &&
      content.some((p) => p.type === "text" && p.cache_control?.ttl === "1h"),
  );

export function poolMeter(
  chat: ChatModel,
  reservedUsd: number,
): { chat: ChatModel; spentUsd: () => number } {
  let spent = 0;
  return {
    spentUsd: () => spent,
    chat: {
      async complete(request) {
        const price = poolPrice(request.model);
        if (!price)
          throw new PoolLimitError(`No pool price for ${request.model}`);
        // As if none of it were cached and all of it were written to the cache, the dearest way to read it.
        const inputUsd =
          (mostTokens(request.messages) *
            (longCache(request.messages) ? price.write1h : price.write5m)) /
          1_000_000;
        const asked = Math.min(
          request.maxTokens ?? POOL_MAX_TOKENS,
          POOL_MAX_TOKENS,
        );
        const maxTokens = Math.min(
          asked,
          Math.floor(
            ((reservedUsd - spent - inputUsd) * 1_000_000) / price.output,
          ),
        );
        if (maxTokens < Math.min(asked, LEAST_TOKENS))
          throw new PoolLimitError("The run's reserved money is used up");
        const mostUsd = inputUsd + (maxTokens * price.output) / 1_000_000;
        try {
          const result = await chat.complete({ ...request, maxTokens });
          spent += result.usage?.cost ?? mostUsd;
          return result;
        } catch (error) {
          if (error instanceof DeclinedError) spent += error.costUsd;
          // Refused with an HTTP error before it began: not billed. Anything else may have been, in part.
          else if (
            !(error instanceof OpenRouterError && error.status !== undefined)
          )
            spent += mostUsd;
          throw error;
        }
      },
    },
  };
}
