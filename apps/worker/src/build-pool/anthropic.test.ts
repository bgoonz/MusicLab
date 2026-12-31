import { describe, expect, it } from "vitest";
import type { CompletionRequest } from "@practice-lab/generator";
import { DeclinedError, createAnthropicModel, poolStop } from "./anthropic";
import { PoolLimitError, mostTokens, poolMeter } from "./meter";
import { pretendAnthropic, refuses, says } from "./test-anthropic";

const request = (more: Partial<CompletionRequest> = {}): CompletionRequest => ({
  model: "anthropic/claude-opus-5.5",
  effort: "medium",
  messages: [
    {
      role: "system",
      content: [
        {
          type: "text",
          text: "Rules",
          cache_control: { type: "ephemeral" },
        },
      ],
    },
    {
      role: "user",
      content: [
        { type: "text", text: "a drone" },
        {
          type: "image_url",
          image_url: { url: "data:image/jpeg;base64,AAAA" },
        },
      ],
    },
  ],
  ...more,
});
const failure = (work: Promise<unknown>) =>
  work.then(
    () => {
      throw new Error("it worked");
    },
    (error: Error) => error,
  );

describe("the Anthropic client", () => {
  it("sends the request as Anthropic takes it", async () => {
    const { chat, asked, headers } = pretendAnthropic(says("Hi"));
    await chat.complete(request({ maxTokens: 9_000 }));
    expect(asked[0]).toEqual({
      model: "claude-opus-5-5",
      max_tokens: 9_000,
      stream: true,
      system: [
        { type: "text", text: "Rules", cache_control: { type: "ephemeral" } },
      ],
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "a drone" },
            {
              type: "image",
              source: {
                type: "base64",
                media_type: "image/jpeg",
                data: "AAAA",
              },
            },
          ],
        },
      ],
      thinking: { type: "adaptive", display: "summarized" },
      output_config: { effort: "medium" },
    });
    expect(headers[0]!.get("authorization")).toBe("Bearer pretend");
  });

  it("works out the cost from every kind of token", async () => {
    const { chat } = pretendAnthropic(
      says("Hi", {
        input: 1_000,
        write5m: 40_000,
        write1h: 10_000,
        read: 100_000,
        output: 5_000,
      }),
    );
    const { text, usage, finishReason } = await chat.complete(request());
    expect(text).toBe("Hi");
    expect(finishReason).toBe("stop");
    // 0.004 + 0.2 + 0.08 + 0.02 + 0.1
    expect(usage!.cost).toBeCloseTo(0.404, 6);
    expect(usage).toMatchObject({
      model: "anthropic/claude-opus-5.5",
      promptTokens: 151_000,
      cachedTokens: 100_000,
      completionTokens: 5_000,
    });
  });

  it("hands on the summary of the thinking, each block an end of its own", async () => {
    const { chat } = pretendAnthropic(
      says("Hi", {}, "end_turn", ["First this", "Then that."]),
    );
    const heard: string[] = [];
    const { text } = await chat.complete(
      request({ onThinking: (delta) => heard.push(delta) }),
    );
    expect(text).toBe("Hi");
    expect(heard.join("")).toBe("First this\nThen that.\n\n");
  });

  it("says when a reply was cut off", async () => {
    const { chat } = pretendAnthropic(says("Hi", {}, "max_tokens"));
    expect((await chat.complete(request())).finishReason).toBe("length");
  });

  it("asks once: an overloaded service is a temporary error for the generator to handle", async () => {
    const { chat, asked } = pretendAnthropic(
      refuses(529, "overloaded_error", "Overloaded"),
    );
    expect(await failure(chat.complete(request()))).toMatchObject({
      status: 529,
      transient: true,
    });
    expect(asked).toHaveLength(1);
  });

  it("calls a stream that ends early a dropped connection", async () => {
    const { chat } = pretendAnthropic(says("Hi", {}, null));
    expect(await failure(chat.complete(request()))).toMatchObject({
      status: undefined,
      transient: true,
    });
  });

  it("gives up on a service that never answers", async () => {
    const chat = createAnthropicModel({
      apiKey: "k",
      firstEventMs: 5,
      fetch: (_url, init) =>
        new Promise((_resolve, reject) =>
          init!.signal!.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          ),
        ),
    });
    expect(await failure(chat.complete(request()))).toMatchObject({
      name: "OpenRouterError",
      transient: true,
    });
  });

  it("knows a declined request, and what it cost", async () => {
    const { chat } = pretendAnthropic(says("", { output: 1_000 }, "refusal"));
    const error = await failure(chat.complete(request()));
    expect(error).toBeInstanceOf(DeclinedError);
    expect((error as DeclinedError).costUsd).toBeCloseTo(0.02, 6);
    expect(poolStop(error)).toBeNull();
  });

  it.each([
    [402, "billing_error", "Billing problem", undefined, "no_credit"],
    [
      400,
      "invalid_request_error",
      "Your credit balance is too low to access the Anthropic API.",
      undefined,
      "no_credit",
    ],
    [
      400,
      "invalid_request_error",
      "You have reached your specified workspace API usage limits.",
      undefined,
      "limit",
    ],
    [429, "rate_limit_error", "Limit", "enforced_spend_limit_reached", "limit"],
    [401, "authentication_error", "invalid x-api-key", undefined, "key"],
    [403, "permission_error", "Not allowed", undefined, "key"],
    [429, "rate_limit_error", "Too many tokens", undefined, null],
    [400, "invalid_request_error", "messages: too long", undefined, null],
    [529, "overloaded_error", "Overloaded", undefined, null],
  ])(
    "a %i %s (%s) stops the pool: %s",
    async (status, type, message, code, stop) => {
      const { chat } = pretendAnthropic(refuses(status, type, message, code));
      const error = await failure(chat.complete(request()));
      expect(poolStop(error)).toBe(stop);
      if (stop) expect(error).toMatchObject({ transient: false });
    },
  );
});

describe("the meter", () => {
  it("counts instructions at half their bytes, people's text at a token a byte", () => {
    expect(
      mostTokens([
        { role: "system", content: "x".repeat(1_000) },
        { role: "user", content: "é".repeat(100) },
      ]),
    ).toBe(1_000 + 500 + 200);
  });

  it("lets a call write only what the money left can pay", async () => {
    const { chat, asked } = pretendAnthropic(says("Hi", { output: 25_000 }));
    const meter = poolMeter(chat, 1);
    await meter.chat.complete(request());
    expect(asked[0]!.max_tokens).toBe(32_000);
    expect(meter.spentUsd()).toBeCloseTo(0.5, 6);
    await meter.chat.complete(request());
    // Half a dollar less the input's most, at $20 a million.
    expect(asked[1]!.max_tokens).toBeLessThan(25_000);
    expect(asked[1]!.max_tokens).toBeGreaterThan(20_000);
    expect(await failure(meter.chat.complete(request()))).toBeInstanceOf(
      PoolLimitError,
    );
    expect(asked).toHaveLength(2);
  });

  it("counts a dropped call at its most, and a refused one at nothing", async () => {
    const { chat } = pretendAnthropic(
      refuses(529, "overloaded_error", "Overloaded"),
      says("Hi", {}, null),
    );
    const meter = poolMeter(chat, 2);
    await failure(meter.chat.complete(request()));
    expect(meter.spentUsd()).toBe(0);
    await failure(meter.chat.complete(request()));
    expect(meter.spentUsd()).toBeGreaterThan(0.64);
    expect(meter.spentUsd()).toBeLessThan(0.72);
  });

  it("never calls a model it has no price for", async () => {
    const { chat, asked } = pretendAnthropic(says());
    await failure(
      poolMeter(chat, 2).chat.complete(
        request({ model: "openai/gpt-6.2-sol" }),
      ),
    );
    expect(asked).toHaveLength(0);
  });
});
