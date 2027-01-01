import { createAnthropicModel } from "./anthropic";
import { TOOL_REPLY } from "../test-app";

/** A pretend Anthropic for the pool's tests: it takes the real client's requests and answers as the API does. */

export interface Asked {
  model: string;
  max_tokens: number;
  system?: unknown;
  messages: { role: string; content: unknown[] }[];
  output_config: { effort: string };
}
export type Answer = (
  asked: Asked,
  signal?: AbortSignal | null,
) => Response | Promise<Response>;

const sse = (events: { type: string }[]) =>
  new Response(
    events
      .map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`)
      .join(""),
    { headers: { "content-type": "text/event-stream" } },
  );

export interface Usage {
  input?: number;
  write5m?: number;
  write1h?: number;
  read?: number;
  output?: number;
}

/** A finished message. By default 100,000 output tokens' worth is far more than a tool: pass what matters. */
export const says =
  (
    text: string = TOOL_REPLY,
    usage: Usage = { output: 25_000 },
    stop: string | null = "end_turn",
    /** Blocks of summarized thinking before the answer. */
    thinking: string[] = [],
  ): Answer =>
  () =>
    sse([
      {
        type: "message_start",
        message: {
          id: "msg_1",
          type: "message",
          role: "assistant",
          content: [],
          usage: {
            input_tokens: usage.input ?? 0,
            cache_read_input_tokens: usage.read ?? 0,
            cache_creation_input_tokens:
              (usage.write5m ?? 0) + (usage.write1h ?? 0),
            cache_creation: {
              ephemeral_5m_input_tokens: usage.write5m ?? 0,
              ephemeral_1h_input_tokens: usage.write1h ?? 0,
            },
            output_tokens: 1,
          },
        },
      },
      ...thinking.flatMap((said) => [
        {
          type: "content_block_start",
          index: 0,
          content_block: { type: "thinking", thinking: "", signature: "" },
        },
        {
          type: "content_block_delta",
          index: 0,
          delta: { type: "thinking_delta", thinking: said },
        },
        { type: "content_block_stop", index: 0 },
      ]),
      {
        type: "content_block_start",
        index: 0,
        content_block: { type: "text", text: "" },
      },
      {
        type: "content_block_delta",
        index: 0,
        delta: { type: "text_delta", text },
      },
      { type: "content_block_stop", index: 0 },
      ...(stop
        ? [
            {
              type: "message_delta",
              delta: { stop_reason: stop },
              usage: { output_tokens: usage.output ?? 0 },
            },
            { type: "message_stop" },
          ]
        : []),
    ] as { type: string }[]);

export const refuses =
  (status: number, type: string, message: string, code?: string): Answer =>
  () =>
    Response.json(
      {
        type: "error",
        error: {
          type,
          message,
          ...(code ? { details: { error_code: code } } : {}),
        },
      },
      { status },
    );

/** Answers in turn; the last one again and again. */
export function pretendAnthropic(...answers: Answer[]) {
  const asked: Asked[] = [];
  const headers: Headers[] = [];
  const fetcher = (async (_url, init) => {
    const body = JSON.parse(String(init?.body)) as Asked;
    asked.push(body);
    headers.push(new Headers(init?.headers));
    return answers[Math.min(asked.length, answers.length) - 1]!(
      body,
      init?.signal,
    );
  }) as typeof fetch;
  return {
    asked,
    headers,
    chat: createAnthropicModel({ apiKey: "pretend", fetch: fetcher }),
  };
}
