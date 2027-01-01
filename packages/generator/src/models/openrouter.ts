import {
  NETWORK_FAILURE,
  apiFetch,
  isTemporaryStatus,
  retryAfterMs,
  type Effort,
  type GenerateUsage,
  type ModelInfo,
} from "@practice-lab/protocol";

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
  /**
   * The most this call can cost in dollars, when the caller knows: what a spending limit counts it as if its
   * cost is never reported (it was stopped part-way). Not sent to OpenRouter.
   */
  mostUsd?: number;
  /**
   * OpenRouter's sticky-routing key (`session_id`, at most 256 characters): every request with the
   * same id goes to the provider that served the first one, per model, so a cached prompt prefix is
   * found again instead of landing on one of the model's other providers with an empty cache. It
   * falls back to another provider when that one fails, and lapses after an hour of no requests.
   * Never anything about the person: builds send the prompt's version (generate.ts).
   */
  sessionId?: string;
  /** Called as text streams in, with the total characters so far. */
  onText?: (totalChars: number) => void;
  /**
   * Called whenever anything arrives from the model service, keep-alive comments included. While a
   * model reasons this can be the only sign the request is alive.
   */
  onActivity?: () => void;
  /**
   * Asks for the model's thinking, and is called with each new piece: a summary or the thinking itself, as the
   * model's maker allows, or never. Raw and untrusted: only thinking.ts may decide what of it is shown.
   */
  onThinking?: (delta: string) => void;
}

export interface CompletionResult {
  text: string;
  finishReason: string | null;
  usage?: GenerateUsage;
  /**
   * The same call's usage in full, for measurement (generate.ts AttemptRecord). Every count the
   * provider didn't report is null, never 0. `usage` above stays what hosts, the meter and the
   * credit settlement read.
   */
  detail?: CallUsage;
}

/** One call's usage as OpenRouter reported it. A field the final usage chunk left out is null. */
export interface CallUsage {
  /** The model OpenRouter says answered (it can differ from the one asked for). */
  resolvedModel: string | null;
  /** The upstream provider, when the stream names it. */
  provider: string | null;
  /** OpenRouter's generation id, for its generation metadata endpoint. */
  generationId: string | null;
  /** Prompt tokens, including cache reads and writes as OpenRouter counts them. */
  promptTokens: number | null;
  completionTokens: number | null;
  cacheReadTokens: number | null;
  cacheWriteTokens: number | null;
  /** Reasoning tokens (already part of completionTokens on OpenRouter). */
  reasoningTokens: number | null;
  cost: number | null;
}

const num = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const str = (value: unknown): string | null =>
  typeof value === "string" && value ? value : null;

/** A call whose usage never arrived: every count unknown. */
export function unknownUsage(): CallUsage {
  return {
    resolvedModel: null,
    provider: null,
    generationId: null,
    promptTokens: null,
    completionTokens: null,
    cacheReadTokens: null,
    cacheWriteTokens: null,
    reasoningTokens: null,
    cost: null,
  };
}

/** Anything that can complete a chat. OpenRouter in the app; a scripted fake in tests. */
export interface ChatModel {
  complete(request: CompletionRequest): Promise<CompletionResult>;
}

export class OpenRouterError extends Error {
  override name = "OpenRouterError";
  /**
   * True for errors worth trying again: the provider overloaded or down (408, 429, 5xx), an error
   * the provider sent mid-stream, a network failure, or a stream that dropped before finishing.
   */
  readonly transient: boolean;
  /** How long OpenRouter asked to wait (its Retry-After), which withRetry honours. */
  readonly retryAfterMs?: number;
  /**
   * What OpenRouter itself said, for logs and telling refusals apart (a 402 out of credit, a 403 key
   * limit, a 403 moderation refusal): its error code, its message, and the moderation reasons. The
   * flagged input OpenRouter may echo back is never kept (it's the user's prompt).
   */
  readonly upstream?: UpstreamErrorDetail;
  constructor(
    message: string,
    readonly status?: number,
    transient?: boolean,
    upstream?: UpstreamErrorDetail,
    retryAfter?: number,
  ) {
    super(message);
    this.transient =
      transient ?? (status !== undefined && isTemporaryStatus(status));
    if (upstream) this.upstream = upstream;
    if (retryAfter !== undefined) this.retryAfterMs = retryAfter;
  }
}

export interface UpstreamErrorDetail {
  code?: number | string;
  message?: string;
  /** Moderation categories OpenRouter gives when it flags a request (metadata.reasons). */
  reasons?: string[];
  provider?: string;
}

/** OpenRouter's error body ({ error: { code, message, metadata } }) as kept on OpenRouterError. */
export function upstreamDetail(
  error:
    | { code?: unknown; message?: unknown; metadata?: unknown }
    | null
    | undefined,
): UpstreamErrorDetail | undefined {
  if (!error || typeof error !== "object") return undefined;
  const metadata = (
    error.metadata && typeof error.metadata === "object" ? error.metadata : {}
  ) as { reasons?: unknown; provider_name?: unknown };
  const detail: UpstreamErrorDetail = {};
  if (typeof error.code === "number" || typeof error.code === "string")
    detail.code = error.code;
  if (typeof error.message === "string")
    detail.message = error.message.slice(0, 500);
  if (Array.isArray(metadata.reasons))
    detail.reasons = metadata.reasons
      .filter((r): r is string => typeof r === "string")
      .slice(0, 10);
  if (typeof metadata.provider_name === "string")
    detail.provider = metadata.provider_name;
  return Object.keys(detail).length ? detail : undefined;
}

function isAbort(error: unknown) {
  return (error as { name?: string } | null)?.name === "AbortError";
}

function explain(status: number, message: string) {
  if (status === 401)
    return "OpenRouter rejected the API key. Check it in Settings.";
  if (status === 402) return "Your OpenRouter account is out of credits.";
  if (status === 429)
    return "OpenRouter rate limit reached. Wait a moment and try again.";
  if (status === 404 && /model/i.test(message))
    return `OpenRouter doesn't know that model: ${message}`;
  return `OpenRouter error ${status}: ${message}`;
}

interface StreamChunk {
  error?: { code?: number | string; message?: string; metadata?: unknown };
  choices?: {
    delta?: {
      content?: string | null;
      reasoning?: string | null;
      reasoning_details?: unknown;
    };
    finish_reason?: string | null;
  }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    cost?: number;
    prompt_tokens_details?: {
      cached_tokens?: number;
      cache_write_tokens?: number;
    };
    completion_tokens_details?: { reasoning_tokens?: number };
  };
  model?: string;
  id?: string;
  provider?: string;
}

/**
 * The thinking in one chunk. OpenRouter gives it as `reasoning`, and in parts as `reasoning_details`; encrypted
 * parts are nobody's to read.
 */
function thinkingIn(delta: {
  reasoning?: unknown;
  reasoning_details?: unknown;
}): string {
  if (typeof delta.reasoning === "string" && delta.reasoning)
    return delta.reasoning;
  if (!Array.isArray(delta.reasoning_details)) return "";
  return delta.reasoning_details
    .map(
      (part: { type?: unknown; summary?: unknown; text?: unknown } | null) =>
        part?.type === "reasoning.summary"
          ? part.summary
          : part?.type === "reasoning.text"
            ? part.text
            : "",
    )
    .filter((text) => typeof text === "string")
    .join("");
}

/**
 * What a request says about reasoning. It improves the code either way and costs the same; its text comes back only
 * when somebody listens. OpenAI's models send a summary only when asked for one.
 */
const reasoningFor = (request: CompletionRequest, shown: boolean) => ({
  effort: request.effort,
  exclude: !shown,
  ...(shown && request.model.startsWith("openai/") ? { summary: "auto" } : {}),
});

export function createOpenRouterModel(options: {
  apiKey: string;
  appTitle?: string;
  referer?: string;
  fetch?: typeof fetch;
}): ChatModel {
  return {
    async complete(request) {
      // Not repeated here: a call can cost money. completeWithRetry and completeUnlessRefused decide.
      const send = (shown: boolean) =>
        apiFetch(
          "never",
          `${API}/chat/completions`,
          {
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
              ...(request.sessionId
                ? { session_id: request.sessionId.slice(0, 256) }
                : {}),
              reasoning: reasoningFor(request, shown),
              // Ask for the final usage chunk both ways OpenRouter understands.
              usage: { include: true },
              stream_options: { include_usage: true },
            }),
          },
          { fetch: options.fetch },
        );
      let response: Response;
      try {
        response = await send(Boolean(request.onThinking));
        // Refused before it began, so unpaid: perhaps over the thinking we asked for. A build never fails for that.
        if (request.onThinking && response.status === 400)
          response = await send(false);
      } catch (error) {
        if (isAbort(error) || request.signal?.aborted) throw error;
        throw new OpenRouterError(
          `Couldn't reach the model service${detail(error)}.`,
          undefined,
          true,
        );
      }

      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as {
          error?: { code?: unknown; message?: string; metadata?: unknown };
        } | null;
        throw new OpenRouterError(
          explain(response.status, body?.error?.message ?? response.statusText),
          response.status,
          undefined,
          upstreamDetail(body?.error),
          retryAfterMs(response.headers),
        );
      }

      let text = "";
      let finishReason: string | null = null;
      let finished = false;
      let usage: GenerateUsage | undefined;
      let callUsage: CallUsage | undefined;
      let resolvedModel: string | null = null;
      let provider: string | null = null;
      let generationId: string | null = null;
      let buffer = "";
      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      const handle = (line: string) => {
        // Lines starting with ":" are keep-alive comments such as ": OPENROUTER PROCESSING".
        if (!line.startsWith("data:")) return;
        const data = line.slice(5).trim();
        if (data === "[DONE]") finished = true;
        if (!data || data === "[DONE]") return;
        let chunk: StreamChunk;
        try {
          chunk = JSON.parse(data) as StreamChunk;
        } catch {
          throw new OpenRouterError(
            "The model service sent a garbled reply.",
            undefined,
            true,
          );
        }
        if (chunk.error)
          throw new OpenRouterError(
            `The model stopped with an error: ${chunk.error.message ?? chunk.error.code}`,
            undefined,
            true,
            upstreamDetail(chunk.error),
          );
        resolvedModel = str(chunk.model) ?? resolvedModel;
        provider = str(chunk.provider) ?? provider;
        generationId = str(chunk.id) ?? generationId;
        const choice = chunk.choices?.[0];
        if (request.onThinking && choice?.delta) {
          const thinking = thinkingIn(choice.delta);
          if (thinking) request.onThinking(thinking);
        }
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
          callUsage = {
            resolvedModel,
            provider,
            generationId,
            promptTokens: num(chunk.usage.prompt_tokens),
            completionTokens: num(chunk.usage.completion_tokens),
            cacheReadTokens: num(
              chunk.usage.prompt_tokens_details?.cached_tokens,
            ),
            cacheWriteTokens: num(
              chunk.usage.prompt_tokens_details?.cache_write_tokens,
            ),
            reasoningTokens: num(
              chunk.usage.completion_tokens_details?.reasoning_tokens,
            ),
            cost: num(chunk.usage.cost),
          };
        }
      };

      for (;;) {
        let done: boolean;
        let value: Uint8Array | undefined;
        try {
          ({ done, value } = await reader.read());
        } catch (error) {
          if (isAbort(error) || request.signal?.aborted) throw error;
          throw new OpenRouterError(
            `The connection to the model dropped${detail(error)}.`,
            undefined,
            true,
          );
        }
        if (value?.length) request.onActivity?.();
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
      // provider cut off), holds half an answer at best: worth asking again, not a "too long" reply.
      if (!finishReason && !finished)
        throw new OpenRouterError(
          "The connection to the model dropped before the reply finished.",
          undefined,
          true,
        );
      return {
        text,
        finishReason,
        usage,
        detail: callUsage ?? {
          ...unknownUsage(),
          resolvedModel,
          provider,
          generationId,
        },
      };
    },
  };
}

/**
 * A network error's own text, unless it's a browser's bare network message ("Load failed",
 * "Failed to fetch", "NetworkError…"), which people shouldn't see.
 */
function detail(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return NETWORK_FAILURE.test(message) || !message ? "" : `: ${message}`;
}

/** How often, at most, a quiet stretch (the model thinking) is reported as progress. */
export const ACTIVITY_EVERY_MS = 4_000;

/**
 * `onText` and `onActivity` for a request that reports `{ type: "progress", chars }`: every new bit
 * of text, and, while no text comes (the model is reasoning), the same count again every few
 * seconds when the service sends anything, so the app can tell a slow build from a stuck one.
 */
export function progressCallbacks(
  report: (chars: number) => void,
  now: () => number = Date.now,
) {
  let chars = 0;
  let last = now();
  return {
    onText: (total: number) => {
      chars = total;
      last = now();
      report(total);
    },
    onActivity: () => {
      if (now() - last < ACTIVITY_EVERY_MS) return;
      last = now();
      report(chars);
    },
  };
}

/** What new users start with: Claude Opus 5.5 at medium effort (see the model comparison in the admin dashboard). */
export const DEFAULT_MODEL = "anthropic/claude-opus-5.5";
export const DEFAULT_EFFORT = "medium" as const;

/**
 * Shown first in the model picker, in this order, when OpenRouter lists them. The first four
 * are the ones tested in the model comparison; keep in step with apps/web/src/workshop/models/model-guide.ts.
 */
export const RECOMMENDED_MODELS = [
  "anthropic/claude-opus-5.5",
  "openai/gpt-6.2-sol",
  "moonshotai/kimi-k3",
  "deepseek/deepseek-v4.1-flash",
  "anthropic/claude-sonnet-5.5",
  "anthropic/claude-haiku-5.5",
  "anthropic/claude-opus-5.6",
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
export async function listModels(doFetch?: typeof fetch): Promise<ModelInfo[]> {
  const response = await apiFetch("read", `${API}/models`, undefined, {
    fetch: doFetch,
  });
  if (!response.ok)
    throw new OpenRouterError(
      `Couldn't load the model list (${response.status}).`,
      response.status,
    );
  const { data } = (await response.json()) as { data: RawModel[] };
  const perMillion = (price?: string) =>
    price === undefined || Number.isNaN(Number(price))
      ? null
      : Math.round(Number(price) * 1e6 * 1000) / 1000;
  return data
    .filter(
      (m) =>
        !m.architecture?.output_modalities ||
        m.architecture.output_modalities.includes("text"),
    )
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
export async function checkApiKey(apiKey: string, doFetch?: typeof fetch) {
  const response = await apiFetch(
    "read",
    `${API}/key`,
    { headers: { Authorization: `Bearer ${apiKey}` } },
    { fetch: doFetch },
  );
  if (!response.ok)
    throw new OpenRouterError(
      explain(response.status, "key check failed"),
      response.status,
    );
  const { data } = (await response.json()) as {
    data?: { label?: string; limit_remaining?: number | null; usage?: number };
  };
  const remaining = data?.limit_remaining;
  return remaining === null || remaining === undefined
    ? "Key works."
    : `Key works. $${remaining.toFixed(2)} of its limit remaining.`;
}
