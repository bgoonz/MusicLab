import { GenerationError } from "./generate";
import { OpenRouterError } from "./models/openrouter";

/**
 * What to tell the user when a model run fails. Our own errors are already written for them; anything
 * else gets `failure` ("Generation failed", "Planning failed", …) in front of its message.
 */
export function failureMessage(error: unknown, failure: string): string {
  if (error instanceof GenerationError || error instanceof OpenRouterError)
    return error.message;
  return `${failure}: ${error instanceof Error ? error.message : String(error)}`;
}
