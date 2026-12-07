import type { Effort, GenerateUsage, ModelInfo } from "@practice-lab/protocol";

/**
 * A minimal OpenRouter chat client built on fetch, so the same code runs in the browser (with
 * the user's own key) and on the server (with the deployment's key).
 */

const API = "https://openrouter.ai/api/v1";

export interface TextPart {
  type: "text";
  text: string;
  cache_control?: { type: "ephemeral"; ttl?: "5m" | "1h" };
}

/** A picture the model can see. `url` is an https URL or a data URL. */
export interface ImagePart {
  type: "image_url";
  image_url: { url: string };
}

export type ContentPart = TextPart | ImagePart;

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string | ContentPart[];
}

export interface CompletionRequest {
  model: string;
  effort: Effort;
  messages: ChatMessage[];
  maxTokens?: number;
  signal?: AbortSignal;
  /** Called as text streams in, with the total characters so far. */
  onText?: (totalChars: number) => void;
}

export interface CompletionResult {
  text: string;
  finishReason: string | null;
  usage?: GenerateUsage;
}

/** Anything that can complete a chat. OpenRouter in the app; a scripted fake in tests. */
export interface ChatModel {
  complete(request: CompletionRequest): Promise<CompletionResult>;
}

export class OpenRouterError extends Error {
  override name = "OpenRouterError";
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

function explain(status: number, message: string) {
  if (status === 401) return "OpenRouter rejected the API key. Check it in Settings.";
  if (status === 402) return "Your OpenRouter account is out of credits.";
  if (status === 429) return "OpenRouter rate limit reached. Wait a moment and try again.";
  if (status === 404 && /model/i.test(message)) return `OpenRouter doesn't know that model: ${message}`;
  return `OpenRouter error ${status}: ${message}`;
}

interface StreamChunk {
  error?: { code?: number | string; message?: string };
  choices?: { delta?: { content?: string | null }; finish_reason?: string | null }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    cost?: number;
    prompt_tokens_details?: { cached_tokens?: number };
  };
  model?: string;
}

export function createOpenRouterModel(options: { apiKey: string; appTitle?: string; referer?: string; fetch?: typeof fetch }): ChatModel {
  const doFetch = options.fetch ?? globalThis.fetch.bind(globalThis);
  return {
    async complete(request) {
      const response = await doFetch(`${API}/chat/completions`, {
        method: "POST",
        signal: request.signal,
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          "Content-Type": "application/json",
          "X-Title": options.appTitle ?? "Practice Lab",
          ...(options.referer ? { "HTTP-Referer": options.referer } : {}),
        },
        body: JSON.stringify({
          model: request.model,
          messages: request.messages,
          stream: true,
          max_tokens: request.maxTokens ?? 64_000,
          // Reasoning improves the code; its text isn't needed, only the answer.
          reasoning: { effort: request.effort, exclude: true },
          // Ask for the final usage chunk both ways OpenRouter understands.
          usage: { include: true },
          stream_options: { include_usage: true },
        }),
      });

      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new OpenRouterError(explain(response.status, body?.error?.message ?? response.statusText), response.status);
      }

      let text = "";
      let finishReason: string | null = null;
      let finished = false;
      let usage: GenerateUsage | undefined;
      let buffer = "";
      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      const handle = (line: string) => {
        // Lines starting with ":" are keep-alive comments such as ": OPENROUTER PROCESSING".
        if (!line.startsWith("data:")) return;
        const data = line.slice(5).trim();
        if (data === "[DONE]") finished = true;
        if (!data || data === "[DONE]") return;
        const chunk = JSON.parse(data) as StreamChunk;
        if (chunk.error) throw new OpenRouterError(`The model stopped with an error: ${chunk.error.message ?? chunk.error.code}`);
        const choice = chunk.choices?.[0];
        if (choice?.delta?.content) {
          text += choice.delta.content;
          request.onText?.(text.length);
        }
        if (choice?.finish_reason) finishReason = choice.finish_reason;
        if (chunk.usage) {
          usage = {
            model: chunk.model ?? request.model,
            promptTokens: chunk.usage.prompt_tokens ?? 0,
            completionTokens: chunk.usage.completion_tokens ?? 0,
            cachedTokens: chunk.usage.prompt_tokens_details?.cached_tokens ?? 0,
            cost: chunk.usage.cost,
          };
        }
      };

      for (;;) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        let newline: number;
        while ((newline = buffer.indexOf("\n")) >= 0) {
          handle(buffer.slice(0, newline).trimEnd());
          buffer = buffer.slice(newline + 1);
        }
        if (done) break;
      }
      if (buffer.trim()) handle(buffer.trim());
      // A stream that just stopped, with no finish_reason and no [DONE] (a dropped connection, a
      // provider cut off), may hold half an answer: treat it as cut off, like running out of tokens.
      if (!finishReason && !finished) finishReason = "length";
      return { text, finishReason, usage };
    },
  };
}

/** What new users start with: Claude Opus 5.5 at medium effort (see the model comparison in the admin dashboard). */
export const DEFAULT_MODEL = "anthropic/claude-opus-5.5";
export const DEFAULT_EFFORT = "medium" as const;

/**
 * Shown first in the model picker, in this order, when OpenRouter lists them. The first four
 * are the ones tested in the model comparison; keep in step with apps/web/src/workshop/model-guide.ts.
 */
export const RECOMMENDED_MODELS = [
  "anthropic/claude-opus-5.5",
  "openai/gpt-6.2-sol",
  "moonshotai/kimi-k3",
  "deepseek/deepseek-v4.1-flash",
  "anthropic/claude-sonnet-5.5",
  "anthropic/claude-haiku-5.5",
  "anthropic/claude-fable-5.2",
  "google/gemini-4-carbon",
  "amazon/ergo-1.0",
  "moonshotai/kimi-k3.1-pro",
  "z-ai/glm-5.3-prime",
  "x-ai/grok-4.7",
  "google/gemini-4-argon",
];

interface RawModel {
  id: string;
  name?: string;
  context_length?: number;
  pricing?: { prompt?: string; completion?: string };
  architecture?: { output_modalities?: string[] };
}

/** OpenRouter's public model list (no key needed), recommended models first. */
export async function listModels(doFetch: typeof fetch = globalThis.fetch.bind(globalThis)): Promise<ModelInfo[]> {
  const response = await doFetch(`${API}/models`);
  if (!response.ok) throw new OpenRouterError(`Couldn't load the model list (${response.status}).`, response.status);
  const { data } = (await response.json()) as { data: RawModel[] };
  const perMillion = (price?: string) => (price === undefined || Number.isNaN(Number(price)) ? null : Math.round(Number(price) * 1e6 * 1000) / 1000);
  return data
    .filter((m) => !m.architecture?.output_modalities || m.architecture.output_modalities.includes("text"))
    .map((m) => ({
      id: m.id,
      name: m.name ?? m.id,
      inputPrice: perMillion(m.pricing?.prompt),
      outputPrice: perMillion(m.pricing?.completion),
      contextLength: m.context_length ?? null,
      recommended: RECOMMENDED_MODELS.includes(m.id),
    }))
    .sort((a, b) => {
      const ra = RECOMMENDED_MODELS.indexOf(a.id);
      const rb = RECOMMENDED_MODELS.indexOf(b.id);
      if (ra !== rb) return (ra < 0 ? Infinity : ra) - (rb < 0 ? Infinity : rb);
      return a.name.localeCompare(b.name);
    });
}

/** Checks a key against OpenRouter; resolves to a short description or throws. */
export async function checkApiKey(apiKey: string, doFetch: typeof fetch = globalThis.fetch.bind(globalThis)) {
  const response = await doFetch(`${API}/key`, { headers: { Authorization: `Bearer ${apiKey}` } });
  if (!response.ok) throw new OpenRouterError(explain(response.status, "key check failed"), response.status);
  const { data } = (await response.json()) as { data?: { label?: string; limit_remaining?: number | null; usage?: number } };
  const remaining = data?.limit_remaining;
  return remaining === null || remaining === undefined ? "Key works." : `Key works. $${remaining.toFixed(2)} of its limit remaining.`;
}
