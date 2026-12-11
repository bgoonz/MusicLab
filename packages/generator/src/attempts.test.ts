// Per-attempt usage (Investigation 07): every model call a request makes is recorded by role, with
// counts the provider didn't report kept as null, and the hosted meter's `usage` left as it was.
import { describe, expect, it, vi } from "vitest";

// These tests script each model call in order, so they run without the brief (brief.test.ts covers it;
// it is on by default since 11 December).
vi.mock("./brief", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./brief")>()),
  BRIEF_ENABLED: false,
}));
import { parseToolFile } from "@practice-lab/protocol";
import {
  addUsage,
  buildMessages,
  buildSystemPrompt,
  createOpenRouterModel,
  generateTool,
  OpenRouterError,
  type AttemptRecord,
  type ChatModel,
  type CompletionResult,
} from "./index";

const noSleep = async () => {};
const sources = {
  reference: "# SDK reference",
  conventions: "# Templates",
  templates: [
    { file: "b.html", source: "<p>b</p>" },
    { file: "a.html", source: "<p>a</p>" },
  ],
};

const toolReply = () =>
  `A tool.\n\n\`\`\`html\n<script type="application/lab-manifest">\n${JSON.stringify({ id: "x", version: 1, sdkVersion: "0", title: "Pulse", description: "d", category: "Metronome", instructions: "i" })}\n</script>\n<button>Go</button>\n<script>lab.clock.bpm = 90;</script>\n\`\`\``;

const baseTool = () =>
  parseToolFile(
    `<script type="application/lab-manifest">{"id":"mine","version":1,"sdkVersion":"0","title":"Mine","category":"Rhythm"}</script><script>lab.clock.bpm = 80;</script>`,
  );

/** Answers (or throws) in order; a string answer reports usage with cache reads and writes. */
function scripted(...answers: (string | Error | CompletionResult)[]) {
  const calls: string[] = [];
  const chat: ChatModel = {
    async complete(request) {
      calls.push(request.model);
      const next = answers.shift() ?? "";
      if (next instanceof Error) throw next;
      if (typeof next !== "string") return next;
      return {
        text: next,
        finishReason: "stop",
        usage: {
          model: request.model,
          promptTokens: 1000,
          completionTokens: 100,
          cachedTokens: 900,
          cost: 0.02,
        },
        detail: {
          resolvedModel: `${request.model}-20261201`,
          provider: "Anthropic",
          generationId: "gen-1",
          promptTokens: 1000,
          completionTokens: 100,
          cacheReadTokens: 900,
          cacheWriteTokens: 0,
          reasoningTokens: 40,
          cost: 0.02,
        },
      };
    },
  };
  return { chat, calls };
}

const brief = (a: AttemptRecord) => [a.seq, a.role, a.attempt, a.outcome];

describe("attempt records", () => {
  it("records the picker, the first answer and a correction, with full usage", async () => {
    const pick = JSON.stringify({ model: "a/kimi", reason: "simple" });
    const { chat } = scripted(
      pick.replace("a/kimi", "moonshotai/kimi-k3"),
      "no file here",
      toolReply(),
    );
    const reported: AttemptRecord[] = [];
    const result = await generateTool(
      { mode: "create", prompt: "x", autoModel: true },
      { chat, sources, sleep: noSleep, onAttempt: (a) => reported.push(a) },
    );
    expect(result.attempts!.map(brief)).toEqual([
      [1, "picker", null, "answered"],
      [2, "first", 1, "invalid"],
      [3, "correction", 2, "valid"],
    ]);
    // Each record is reported once, when it's final.
    expect(reported.map(brief)).toEqual(result.attempts!.map(brief));
    const first = result.attempts![1]!;
    expect(first.configuredModel).toBe(result.model);
    expect(first.usage).toMatchObject({
      resolvedModel: `${result.model}-20261201`,
      cacheReadTokens: 900,
      cacheWriteTokens: 0,
      reasoningTokens: 40,
      generationId: "gen-1",
    });
    // The meter's usage is unchanged in shape: the three calls summed.
    expect(result.usage).toMatchObject({
      promptTokens: 3000,
      completionTokens: 300,
      cachedTokens: 2700,
    });
    expect(result.usage?.cost).toBeCloseTo(0.06);
  });

  it("labels a request that used two models with both, not just the last", async () => {
    const pick = JSON.stringify({
      model: "anthropic/claude-sonnet-5.5",
      reason: "simple",
    });
    const { chat } = scripted(pick, toolReply());
    const result = await generateTool(
      { mode: "create", prompt: "x", autoModel: true },
      { chat, sources, sleep: noSleep },
    );
    expect(result.usage?.model).toBe(
      "anthropic/claude-opus-5.5 + anthropic/claude-sonnet-5.5",
    );
    expect(
      addUsage(
        { model: "a", promptTokens: 1, completionTokens: 1, cachedTokens: 0 },
        { model: "a", promptTokens: 1, completionTokens: 1, cachedTokens: 0 },
      )?.model,
    ).toBe("a");
  });

  it("records transient failures as retries, the backup model as a fallback, and missing usage as null", async () => {
    const overloaded = () => new OpenRouterError("overloaded", 503);
    const noUsage: CompletionResult = {
      text: toolReply(),
      finishReason: "stop",
    };
    const { chat, calls } = scripted(
      overloaded(),
      overloaded(),
      overloaded(),
      noUsage,
    );
    const result = await generateTool(
      { mode: "repair", base: baseTool(), errors: ["boom"] },
      {
        chat,
        sources,
        sleep: noSleep,
        fallbackModel: "a/sonnet",
        defaultModel: "a/opus",
      },
    );
    expect(calls).toEqual(["a/opus", "a/opus", "a/opus", "a/sonnet"]);
    expect(
      result.attempts!.map((a) => [a.role, a.fallback, a.outcome]),
    ).toEqual([
      ["repair", false, "transient-error"],
      ["retry", false, "transient-error"],
      ["retry", false, "transient-error"],
      ["retry", true, "valid"],
    ]);
    for (const a of result.attempts!) {
      expect(a.usage.promptTokens).toBeNull();
      expect(a.usage.cost).toBeNull();
    }
    expect(result.usage).toBeUndefined();
  });

  it("marks a reply cut off at the output limit as truncated", async () => {
    const { chat } = scripted(
      { text: "```html\n<p>", finishReason: "length" },
      toolReply(),
    );
    const result = await generateTool(
      { mode: "refine", prompt: "x", base: baseTool() },
      { chat, sources, sleep: noSleep },
    );
    expect(result.attempts!.map(brief)).toEqual([
      [1, "first", 1, "truncated"],
      [2, "correction", 2, "valid"],
    ]);
  });

  it("reports a call that failed for good before the error reaches the host", async () => {
    const { chat } = scripted(new OpenRouterError("bad key", 401));
    const reported: AttemptRecord[] = [];
    await expect(
      generateTool(
        { mode: "create", prompt: "x" },
        { chat, sources, sleep: noSleep, onAttempt: (a) => reported.push(a) },
      ),
    ).rejects.toThrow("bad key");
    expect(reported.map(brief)).toEqual([[1, "first", 1, "error"]]);
  });
});

describe("prompt version", () => {
  it("hashes only the static prefix: the same for every request, different per variant", async () => {
    const { chat } = scripted(toolReply(), toolReply());
    const one = await generateTool(
      { mode: "create", prompt: "a metronome" },
      { chat, sources, promptVariant: "full" },
    );
    const two = await generateTool(
      { mode: "create", prompt: "something else entirely", about: "Cellist" },
      { chat, sources, promptVariant: "full" },
    );
    expect(one.prompt).toEqual(two.prompt);
    expect(one.prompt).toMatchObject({
      variant: "full",
      sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
      chars: buildSystemPrompt(sources, "full").length,
      examples: ["a.html", "b.html"],
    });
  });

  it("defaults every host to the lean prompt; full stays available", async () => {
    const request = { mode: "create" as const, prompt: "x" };
    expect(buildMessages(sources, request)).toEqual(
      buildMessages(sources, request, "lean-v1"),
    );
    expect(buildSystemPrompt(sources, "full")).toContain(
      "These are the current templates.",
    );
    const { chat } = scripted(toolReply());
    const result = await generateTool(
      { mode: "create", prompt: "a metronome" },
      { chat, sources },
    );
    expect(result.prompt?.variant).toBe("lean-v1");
  });
});

describe("OpenRouter usage detail", () => {
  it("reads cache writes, reasoning, the provider and the generation id", async () => {
    const lines = [
      'data: {"id":"gen-42","provider":"Google","model":"anthropic/claude-opus-5.5","choices":[{"delta":{"content":"hi"},"finish_reason":"stop"}]}',
      'data: {"id":"gen-42","model":"anthropic/claude-opus-5.5","choices":[],"usage":{"prompt_tokens":5000,"completion_tokens":300,"cost":0.05,"prompt_tokens_details":{"cached_tokens":0,"cache_write_tokens":4800},"completion_tokens_details":{"reasoning_tokens":120}}}',
      "data: [DONE]",
    ];
    const fetch = vi.fn(
      async () => new Response(lines.join("\n") + "\n", { status: 200 }),
    );
    const chat = createOpenRouterModel({ apiKey: "k", fetch });
    const result = await chat.complete({
      model: "anthropic/claude-opus-5.5",
      effort: "low",
      messages: [{ role: "user", content: "x" }],
    });
    expect(result.detail).toEqual({
      resolvedModel: "anthropic/claude-opus-5.5",
      provider: "Google",
      generationId: "gen-42",
      promptTokens: 5000,
      completionTokens: 300,
      cacheReadTokens: 0,
      cacheWriteTokens: 4800,
      reasoningTokens: 120,
      cost: 0.05,
    });
    // What the meter reads is as before.
    expect(result.usage).toEqual({
      model: "anthropic/claude-opus-5.5",
      promptTokens: 5000,
      completionTokens: 300,
      cachedTokens: 0,
      cost: 0.05,
    });
  });

  it("keeps every count null when no usage chunk arrives", async () => {
    const fetch = vi.fn(
      async () =>
        new Response(
          'data: {"choices":[{"delta":{"content":"hi"},"finish_reason":"stop"}]}\ndata: [DONE]\n',
          { status: 200 },
        ),
    );
    const chat = createOpenRouterModel({ apiKey: "k", fetch });
    const result = await chat.complete({
      model: "m",
      effort: "low",
      messages: [{ role: "user", content: "x" }],
    });
    expect(result.usage).toBeUndefined();
    expect(Object.values(result.detail!).every((v) => v === null)).toBe(true);
  });
});

describe("drafts and resuming (a paid build that ran short of credits)", () => {
  it("reports each unusable answer, then carries on from one with a single correction call", async () => {
    const drafts: { text: string; problems: string[]; model: string }[] = [];
    const first = scripted("No file here.", new Error("stopped for credits"));
    await expect(
      generateTool(
        {
          mode: "create",
          prompt: "a metronome",
          model: "anthropic/claude-sonnet-5.5",
        },
        { chat: first.chat, sources, onDraft: (d) => drafts.push(d) },
      ),
    ).rejects.toThrow("stopped for credits");
    expect(drafts).toEqual([
      {
        text: "No file here.",
        problems: [expect.stringContaining("did not contain a tool file")],
        model: "anthropic/claude-sonnet-5.5",
      },
    ]);

    const seen: unknown[] = [];
    const resumed = await generateTool(
      { mode: "create", prompt: "a metronome", autoModel: true },
      {
        chat: {
          complete: async (request) => {
            seen.push(request);
            return { text: toolReply(), finishReason: "stop" };
          },
        },
        sources,
        resumeFrom: drafts[0]!,
      },
    );
    expect(resumed.tool.manifest.title).toBe("Pulse");
    // One call, on the draft's model (Auto off), with the draft and its problems sent back.
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ model: "anthropic/claude-sonnet-5.5" });
    expect(JSON.stringify(seen[0])).toContain("No file here.");
    expect(JSON.stringify(seen[0])).toContain("can't be used yet");
    expect(resumed.attempts?.map((a) => a.role)).toEqual(["correction"]);
  });
});
