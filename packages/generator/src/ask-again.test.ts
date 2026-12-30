import { describe, expect, it, vi } from "vitest";
import { completeUnlessRefused, completeWithRetry } from "./generate";
import {
  createOpenRouterModel,
  OpenRouterError,
  type ChatModel,
  type CompletionResult,
} from "./models/openrouter";

const request = { model: "m", effort: "low" as const, messages: [] };
const answer: CompletionResult = { text: "ok", finishReason: "stop" };
const refused = new OpenRouterError("busy", 503);
const dropped = new OpenRouterError("dropped", undefined, true);

function chatThat(...outcomes: (Error | CompletionResult)[]) {
  const complete = vi.fn<ChatModel["complete"]>(async () => {
    const next = outcomes.length > 1 ? outcomes.shift()! : outcomes[0]!;
    if (next instanceof Error) throw next;
    return next;
  });
  return { chat: { complete }, complete };
}
const noWait = async () => {};

describe("completeUnlessRefused", () => {
  it("asks again when the service turned the call away before it ran", async () => {
    const { chat, complete } = chatThat(refused, answer);
    expect(await completeUnlessRefused(chat, request, { sleep: noWait })).toBe(
      answer,
    );
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it("doesn't repeat a call that broke off, which may have been billed, or a plain refusal", async () => {
    for (const error of [dropped, new OpenRouterError("no credit", 402)]) {
      const { chat, complete } = chatThat(error);
      await expect(
        completeUnlessRefused(chat, request, { sleep: noWait }),
      ).rejects.toBe(error);
      expect(complete).toHaveBeenCalledTimes(1);
    }
  });
});

it("waits as long as OpenRouter's Retry-After asks", async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      new Response("{}", { status: 429, headers: { "Retry-After": "7" } }),
    )
    .mockResolvedValueOnce(new Response("{}", { status: 401 }));
  const waited: number[] = [];
  await expect(
    completeWithRetry(
      createOpenRouterModel({ apiKey: "k", fetch: send }),
      request,
      { sleep: async (ms) => void waited.push(ms) },
    ),
  ).rejects.toMatchObject({ status: 401 });
  expect(waited).toEqual([7_000]);
});
