import { describe, expect, it, vi } from "vitest";

// These tests script each model call in order, so they run without the brief (brief.test.ts covers it;
// it is on by default since 11 December).
vi.mock("./brief", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./brief")>()),
  BRIEF_ENABLED: false,
}));
import { parseToolFile, type GenerateEvent } from "@practice-lab/protocol";
import {
  buildMessages,
  cacheControl,
  buildSystemPrompt,
  createOpenRouterModel,
  extractToolFile,
  finalizeTool,
  generateTool,
  OpenRouterError,
  type ChatModel,
  type CompletionRequest,
  type CompletionResult,
} from "./index";

const noSleep = async () => {};

const SOURCES = {
  reference: "# SDK reference\nlab.clock …",
  conventions: "# Templates\nConventions…",
  templates: [
    { file: "b.html", source: "<p>b</p>" },
    { file: "a.html", source: "<p>a</p>" },
  ],
};

const toolReply = (
  title = "Pulse Check",
  body = "<button id='go'>Go</button>\n<script>lab.clock.bpm = 90;</script>",
) =>
  `Here's a pulse checker.\n\n\`\`\`html\n<script type="application/lab-manifest">\n${JSON.stringify({ id: "whatever", version: 7, sdkVersion: "0", title, description: "Checks your pulse.", category: "Metronome", instructions: "Play along with the click." })}\n</script>\n${body}\n\`\`\``;

/** A model that returns scripted replies in order and records what it was asked. */
function scripted(...replies: string[]) {
  const calls: CompletionRequest[] = [];
  const chat: ChatModel = {
    async complete(request) {
      calls.push(
        structuredClone({
          ...request,
          signal: undefined,
          onText: undefined,
          onActivity: undefined,
        }),
      );
      const text = replies.shift() ?? "";
      request.onText?.(text.length);
      return {
        text,
        finishReason: "stop",
        usage: {
          model: request.model,
          promptTokens: 100,
          completionTokens: 50,
          cachedTokens: 80,
          cost: 0.01,
        },
      };
    },
  };
  return { chat, calls };
}

describe("prompt", () => {
  it("puts the reference and every template in a stable, cached system prompt", () => {
    const system = buildSystemPrompt(SOURCES, "full");
    expect(system).toContain("# SDK reference");
    expect(system.indexOf('file="a.html"')).toBeLessThan(
      system.indexOf('file="b.html"'),
    );
    expect(
      buildSystemPrompt(
        {
          ...SOURCES,
          templates: [...SOURCES.templates].reverse(),
        },
        "full",
      ),
    ).toBe(system);
    const [first] = buildMessages(SOURCES, { mode: "create", prompt: "x" });
    expect(first).toMatchObject({ role: "system" });
    // Five minutes since 11 December (step 0: builds far apart, no change after them).
    expect(
      (first!.content as { cache_control?: unknown }[])[0]!.cache_control,
    ).toEqual({ type: "ephemeral" });
    expect(cacheControl("1h")).toEqual({ type: "ephemeral", ttl: "1h" });
    expect(system).toContain("Pictures attached to a request");
  });

  it("points the model at the reference's capability list and how capabilities combine", () => {
    const system = buildSystemPrompt(SOURCES);
    expect(system).toContain('"What the SDK gives you"');
    expect(system).toContain('"Combining capabilities"');
    // Tuners show whole cents since 5 December (f7656867); the prompt once said tenths.
    expect(system).not.toContain("tenths of a cent");
  });

  it("tells the model that new tools start easy", () => {
    const system = buildSystemPrompt(SOURCES);
    const guidance = system.slice(
      system.indexOf("How to build a good tool:"),
      system.indexOf("Output format:"),
    );
    expect(guidance).toContain(
      "The tool is playable from the first button press. No setup screen.",
    );
    expect(guidance).toContain(
      "The default tempo is 70 BPM or less (the setting's default, the <lab-tempo> value and any fallback; a ramp or preset starts there too; a score's or recording's own written tempo stays as written), the click on when the exercise has a beat, and only the notes the exercise is about.",
    );
    expect(guidance).toContain(
      "One setting moves from a guided version (fewer choices, hints on) to a free one.",
    );
  });

  it("sends pasted pictures as image parts the model can see", () => {
    const url = "data:image/jpeg;base64,/9j/4AAQ";
    const [, user] = buildMessages(SOURCES, {
      mode: "create",
      prompt: "like this",
      images: [url],
    });
    expect(user).toMatchObject({
      role: "user",
      content: [
        { type: "text", text: expect.stringContaining("like this") },
        { type: "image_url", image_url: { url } },
      ],
    });
    const text = (user!.content as { text?: string }[])[0]?.text ?? "";
    expect(text).toContain("A picture is attached");
  });
});

describe("extracting and finalizing", () => {
  it("takes the fenced file and the summary before it", () => {
    expect(extractToolFile(toolReply())).toMatchObject({
      summary: "Here's a pulse checker.",
    });
    expect(extractToolFile("no tool here")).toBeNull();
  });

  it("keeps the rewrite, not the draft, when a reply holds two tools", () => {
    const file = (reply: string) => extractToolFile(reply)?.file;
    const draft = toolReply("Draft", "<script>lab.clock.bpm = 60;</script>");
    const rewrite = toolReply("Final").replace("Here's a pulse checker.", "");
    const both = `${draft}\n\nWait, that never starts.\n${rewrite}`;
    expect(file(both)).toContain('"Final"');
    expect(file(both)).not.toContain('"Draft"');
    expect(extractToolFile(both)?.summary).toBe("Here's a pulse checker.");
    // The draft stopped mid-script, with no closing fence.
    const stopped = draft.replace("60;</script>\n```", "60;\n  lab.clock.");
    expect(file(`${stopped}\nLet me start over.\n${rewrite}`)).toContain(
      '"Final"',
    );
    // The second one is the unfinished one.
    const cut = rewrite.slice(0, rewrite.indexOf("lab.clock"));
    expect(file(`${draft}\n${cut}`)).toContain('"Draft"');
    // A snippet after the tool is not a tool.
    expect(
      file(`${draft}\nTo change it:\n\`\`\`js\nlab.clock.bpm = 70;\n\`\`\``),
    ).toContain('"Draft"');
  });

  it("keeps a tool whole when its own script holds ``` in a string", () => {
    const script =
      '<script>const tab = "```\\ne|--0--|\\n```"; lab.clock.bpm = 90;</script>';
    const one = toolReply("Fenced", script);
    const alone = extractToolFile(one);
    expect(alone?.file.endsWith(script)).toBe(true);
    expect(alone?.summary).toBe("Here's a pulse checker.");
    expect(finalizeTool(alone!.file).ok).toBe(true);
    // The same with a note after it, without its closing fence, and as the rewrite of a draft.
    expect(extractToolFile(`${one}\nEnjoy!`)?.file).toBe(alone?.file);
    expect(extractToolFile(one.replace(/```$/, ""))?.file).toBe(alone?.file);
    const draft = toolReply("Draft", "<script>lab.clock.bpm = 60;</script>");
    expect(extractToolFile(`${draft}\nAgain:\n${one}`)?.file).toBe(alone?.file);
  });

  it("accepts a reply whose closing fence is missing", () => {
    const reply = toolReply().replace(/```$/, "");
    expect(extractToolFile(reply)?.file).toContain("lab.clock.bpm = 90");
  });

  it("sets the id and version itself instead of trusting the model", () => {
    const created = finalizeTool(extractToolFile(toolReply())!.file);
    expect(created.ok && created.tool.manifest.id).toMatch(
      /^pulse-check-[0-9a-f]{6}$/,
    );
    expect(created.ok && created.tool.manifest.version).toBe(1);

    const base = parseToolFile(
      `<script type="application/lab-manifest">{"id":"mine","version":3,"sdkVersion":"0","title":"Mine","category":"Rhythm"}</script><p>x</p>`,
    );
    const refined = finalizeTool(extractToolFile(toolReply())!.file, base);
    expect(refined.ok && refined.tool.manifest).toMatchObject({
      id: "mine",
      version: 4,
    });
  });

  it("reports sandbox violations and broken manifests as fixable problems", () => {
    const networked = finalizeTool(
      extractToolFile(
        toolReply("T", "<script>fetch('/x'); localStorage.a = 1;</script>"),
      )!.file,
    );
    expect(networked.ok).toBe(false);
    expect(!networked.ok && networked.problems.join(" ")).toMatch(
      /network.*lab\.save/s,
    );
    const badJson = finalizeTool(
      '<script type="application/lab-manifest">{oops</script><script></script>',
    );
    expect(!badJson.ok && badJson.problems[0]).toMatch(/not valid JSON/);
  });
});

describe("generateTool", () => {
  it("returns a valid tool, streaming status and progress", async () => {
    const { chat, calls } = scripted(toolReply());
    const events: GenerateEvent[] = [];
    const result = await generateTool(
      {
        mode: "create",
        prompt: "a pulse checker",
        model: "anthropic/claude-sonnet-5.5",
        effort: "low",
      },
      { chat, sources: SOURCES, onEvent: (e) => events.push(e) },
    );
    expect(result.tool.manifest.title).toBe("Pulse Check");
    expect(result.usage).toMatchObject({
      promptTokens: 100,
      cachedTokens: 80,
      cost: 0.01,
    });
    expect(calls[0]).toMatchObject({
      model: "anthropic/claude-sonnet-5.5",
      effort: "low",
    });
    expect(events.map((e) => e.type)).toEqual(["status", "progress"]);
  });

  it("uses the configured defaults when the request names no model", async () => {
    const { chat, calls } = scripted(toolReply());
    await generateTool(
      { mode: "create", prompt: "x" },
      {
        chat,
        sources: SOURCES,
        defaultModel: "openai/gpt-6.2-sol",
        defaultEffort: "medium",
      },
    );
    expect(calls[0]).toMatchObject({
      model: "openai/gpt-6.2-sol",
      effort: "medium",
    });
  });

  it("sends problems back to the model and accepts the corrected file", async () => {
    const { chat, calls } = scripted(
      toolReply("T", "<script>fetch('/x')</script>"),
      toolReply(),
    );
    const result = await generateTool(
      { mode: "create", prompt: "x" },
      { chat, sources: SOURCES },
    );
    expect(result.tool.manifest.title).toBe("Pulse Check");
    expect(result.usage?.cost).toBeCloseTo(0.02);
    const feedback = calls[1]!.messages.at(-1)!;
    expect(feedback).toMatchObject({ role: "user" });
    expect(String(feedback.content)).toMatch(/no network access/);
    expect(calls[1]!.messages.at(-2)).toMatchObject({ role: "assistant" });
  });

  it("gives up after the attempt limit with the remaining problems", async () => {
    const { chat } = scripted("nothing useful", "still nothing");
    await expect(
      generateTool({ mode: "create", prompt: "x" }, { chat, sources: SOURCES }),
    ).rejects.toThrow(/after 2 attempts.*did not contain a tool file/);
  });

  it("includes the current tool and errors when repairing", async () => {
    const base = parseToolFile(
      `<script type="application/lab-manifest">{"id":"mine","version":1,"sdkVersion":"0","title":"Mine","category":"Rhythm"}</script><script>lab.nope()</script>`,
    );
    const { chat, calls } = scripted(toolReply());
    const result = await generateTool(
      {
        mode: "repair",
        base,
        errors: ["lab.nope is not a function"],
        prompt: "a rhythm tool",
      },
      { chat, sources: SOURCES },
    );
    const message = String(calls[0]!.messages[1]!.content);
    expect(message).toContain("lab.nope()");
    expect(message).toContain("- lab.nope is not a function");
    expect(message).toContain("<original_request>");
    expect(result.tool.manifest).toMatchObject({ id: "mine", version: 2 });
  });
});

describe("OpenRouter client", () => {
  function sse(lines: string[], status = 200) {
    const body = () =>
      new ReadableStream<Uint8Array>({
        start(controller) {
          // Split mid-line to exercise buffering.
          const text = lines.join("\n") + "\n";
          const encoder = new TextEncoder();
          controller.enqueue(encoder.encode(text.slice(0, 37)));
          controller.enqueue(encoder.encode(text.slice(37)));
          controller.close();
        },
      });
    return vi.fn(async () => new Response(body(), { status }));
  }

  it("streams text, ignores keep-alive comments and reads usage", async () => {
    const fetch = sse([
      ": OPENROUTER PROCESSING",
      'data: {"choices":[{"delta":{"content":"Hello "}}]}',
      "",
      'data: {"choices":[{"delta":{"content":"world"},"finish_reason":"stop"}]}',
      'data: {"choices":[{"delta":{"content":""},"finish_reason":"stop"}],"model":"anthropic/claude-opus-5.5","usage":{"prompt_tokens":10,"completion_tokens":2,"cost":0.003,"prompt_tokens_details":{"cached_tokens":8}}}',
      "data: [DONE]",
    ]);
    const progress: number[] = [];
    const chat = createOpenRouterModel({ apiKey: "sk-or-test", fetch });
    const result = await chat.complete({
      model: "anthropic/claude-opus-5.5",
      effort: "high",
      messages: [{ role: "user", content: "hi" }],
      onText: (n) => progress.push(n),
    });
    expect(result).toEqual({
      text: "Hello world",
      finishReason: "stop",
      usage: {
        model: "anthropic/claude-opus-5.5",
        promptTokens: 10,
        completionTokens: 2,
        cachedTokens: 8,
        cost: 0.003,
      },
      // The same usage for measurement: what wasn't reported is null, not 0.
      detail: {
        resolvedModel: "anthropic/claude-opus-5.5",
        provider: null,
        generationId: null,
        promptTokens: 10,
        completionTokens: 2,
        cacheReadTokens: 8,
        cacheWriteTokens: null,
        reasoningTokens: null,
        cost: 0.003,
      },
    });
    expect(progress).toEqual([6, 11]);
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({
      stream: true,
      reasoning: { effort: "high", exclude: true },
    });
    // No sticky-routing session unless the caller gives one.
    expect(JSON.parse(String(init.body))).not.toHaveProperty("session_id");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer sk-or-test",
    );
  });

  it("asks for the thinking only when somebody listens, and hands on every kind OpenRouter sends", async () => {
    const fetch = sse([
      'data: {"choices":[{"delta":{"content":"","reasoning":"One. ","reasoning_details":[{"type":"reasoning.text","text":"One. "}]}}]}',
      'data: {"choices":[{"delta":{"reasoning_details":[{"type":"reasoning.summary","summary":"Two. "},{"type":"reasoning.encrypted","data":"c2VjcmV0"},null,{"type":"reasoning.text","text":null}]}}]}',
      'data: {"choices":[{"delta":{"reasoning":null,"reasoning_details":"odd"}}]}',
      'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}',
      "data: [DONE]",
    ]);
    const heard: string[] = [];
    const ask = (model: string) =>
      createOpenRouterModel({ apiKey: "k", fetch }).complete({
        model,
        effort: "medium",
        messages: [],
        onThinking: (delta) => heard.push(delta),
      });
    expect((await ask("anthropic/claude-sonnet-5.5")).text).toBe("ok");
    expect(heard).toEqual(["One. ", "Two. "]);
    const sent = () =>
      (
        JSON.parse(
          String(
            (fetch.mock.lastCall as unknown as [string, RequestInit])[1].body,
          ),
        ) as { reasoning: unknown }
      ).reasoning;
    expect(sent()).toEqual({ effort: "medium", exclude: false });
    // Only OpenAI's models need to be asked for a summary.
    await ask("openai/gpt-6.2-sol");
    expect(sent()).toEqual({
      effort: "medium",
      exclude: false,
      summary: "auto",
    });
  });

  it("asks again without the thinking when a model's service refuses the request", async () => {
    const asked: unknown[] = [];
    const fetch = vi.fn(async (_url: unknown, init?: RequestInit) => {
      const { reasoning } = JSON.parse(String(init!.body)) as {
        reasoning: { exclude: boolean };
      };
      asked.push(reasoning);
      return reasoning.exclude
        ? new Response(
            'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',
          )
        : new Response('{"error":{"message":"summary: not supported"}}', {
            status: 400,
          });
    });
    const request = { model: "openai/x", effort: "low" as const, messages: [] };
    const model = createOpenRouterModel({
      apiKey: "k",
      fetch: fetch as unknown as typeof globalThis.fetch,
    });
    const { text } = await model.complete({ ...request, onThinking: () => {} });
    expect(text).toBe("ok");
    expect(asked).toEqual([
      { effort: "low", exclude: false, summary: "auto" },
      { effort: "low", exclude: true },
    ]);
  });

  it("sends the sticky-routing session id OpenRouter keeps a model on one provider with", async () => {
    const fetch = sse([
      'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}',
      "data: [DONE]",
    ]);
    await createOpenRouterModel({ apiKey: "k", fetch }).complete({
      model: "anthropic/claude-sonnet-5.5",
      effort: "medium",
      messages: [{ role: "user", content: "hi" }],
      sessionId: `practice-lab-build:x:${"a".repeat(300)}`,
    });
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    const sent = JSON.parse(String(init.body)) as { session_id: string };
    expect(sent.session_id.startsWith("practice-lab-build:x:")).toBe(true);
    expect(sent.session_id).toHaveLength(256);
  });

  it("treats a stream that ends with no finish_reason and no [DONE] as a dropped connection, worth retrying", async () => {
    const request = { model: "m/x", effort: "low" as const, messages: [] };
    const cut = sse([
      'data: {"choices":[{"delta":{"content":"```html\\n<p>half a tool"}}]}',
    ]);
    const dropped = await createOpenRouterModel({ apiKey: "k", fetch: cut })
      .complete(request)
      .catch((error: unknown) => error);
    expect(dropped).toBeInstanceOf(OpenRouterError);
    expect(dropped).toMatchObject({
      transient: true,
      message: expect.stringMatching(/dropped/),
    });
    // A finish_reason, or [DONE], is a stream that ended normally.
    const done = sse([
      'data: {"choices":[{"delta":{"content":"Hi"}}]}',
      "data: [DONE]",
    ]);
    expect(
      await createOpenRouterModel({ apiKey: "k", fetch: done }).complete(
        request,
      ),
    ).toMatchObject({ text: "Hi", finishReason: null });
    const stopped = sse([
      'data: {"choices":[{"delta":{"content":"Hi"},"finish_reason":"stop"}]}',
    ]);
    expect(
      await createOpenRouterModel({ apiKey: "k", fetch: stopped }).complete(
        request,
      ),
    ).toMatchObject({ text: "Hi", finishReason: "stop" });
  });

  it("refuses a tool from a stream that keeps getting cut off, after retrying", async () => {
    const cut = sse([
      `data: ${JSON.stringify({ choices: [{ delta: { content: "```html\n<script>lab.sound.drone('A3')</script>" } }] })}`,
    ]);
    const chat = createOpenRouterModel({ apiKey: "k", fetch: cut });
    await expect(
      generateTool(
        { mode: "create", prompt: "a drone", model: "m/x", effort: "low" },
        {
          chat,
          sources: { reference: "r", conventions: "c", templates: [] },
          sleep: noSleep,
        },
      ),
    ).rejects.toThrow(/dropped/);
  });

  it("marks network failures, garbled chunks and 5xx/429 answers as transient, and key or credit problems as not", async () => {
    const request = { model: "m/x", effort: "low" as const, messages: [] };
    const offline = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(
      createOpenRouterModel({ apiKey: "k", fetch: offline }).complete(request),
    ).rejects.toMatchObject({ transient: true });
    const garbled = sse(["data: {not json"]);
    await expect(
      createOpenRouterModel({ apiKey: "k", fetch: garbled }).complete(request),
    ).rejects.toMatchObject({ transient: true });
    for (const status of [429, 500, 502, 503, 504, 529]) {
      const failing = vi.fn(async () =>
        Response.json({ error: { message: "x" } }, { status }),
      );
      await expect(
        createOpenRouterModel({ apiKey: "k", fetch: failing }).complete(
          request,
        ),
      ).rejects.toMatchObject({ transient: true, status });
    }
    for (const status of [400, 401, 402, 403, 404]) {
      const refused = vi.fn(async () =>
        Response.json({ error: { message: "model x" } }, { status }),
      );
      await expect(
        createOpenRouterModel({ apiKey: "k", fetch: refused }).complete(
          request,
        ),
      ).rejects.toMatchObject({ transient: false, status });
    }
    // Cancelling is never turned into a retryable error.
    const controller = new AbortController();
    controller.abort();
    const aborting = vi.fn(async () => {
      throw new DOMException("Aborted", "AbortError");
    });
    await expect(
      createOpenRouterModel({ apiKey: "k", fetch: aborting }).complete({
        ...request,
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("turns HTTP and mid-stream errors into readable messages", async () => {
    const unauthorized = vi.fn(async () =>
      Response.json({ error: { message: "No auth" } }, { status: 401 }),
    );
    await expect(
      createOpenRouterModel({ apiKey: "bad", fetch: unauthorized }).complete({
        model: "m/x",
        effort: "low",
        messages: [],
      }),
    ).rejects.toThrow(/rejected the API key/);
    const midStream = sse([
      'data: {"error":{"code":502,"message":"Provider overloaded"},"choices":[{"finish_reason":"error"}]}',
    ]);
    await expect(
      createOpenRouterModel({ apiKey: "k", fetch: midStream }).complete({
        model: "m/x",
        effort: "low",
        messages: [],
      }),
    ).rejects.toThrow(/Provider overloaded/);
  });
});

describe("build guards", () => {
  const sources = { reference: "r", conventions: "c", templates: [] };
  /** A model whose calls answer, or throw, in the order given. */
  function flaky(...answers: (string | Error | CompletionResult)[]) {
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
            promptTokens: 1,
            completionTokens: 1,
            cachedTokens: 0,
            cost: 0.01,
          },
        };
      },
    };
    return { chat, calls };
  }
  const overloaded = () =>
    new OpenRouterError("OpenRouter error 503: overloaded", 503);
  const dropped = () =>
    new OpenRouterError(
      "The connection to the model dropped before the reply finished.",
      undefined,
      true,
    );

  it("retries a provider error and a dropped stream, then succeeds", async () => {
    const { chat, calls } = flaky(overloaded(), dropped(), toolReply());
    const events: GenerateEvent[] = [];
    const result = await generateTool(
      { mode: "create", prompt: "x", model: "a/opus" },
      { chat, sources, sleep: noSleep, onEvent: (e) => events.push(e) },
    );
    expect(result.tool.manifest.title).toBe("Pulse Check");
    expect(calls).toEqual(["a/opus", "a/opus", "a/opus"]);
    expect(events).toContainEqual({
      type: "status",
      message: expect.stringMatching(/trying again/),
    });
    // Only the call that answered is in the usage.
    expect(result.usage?.cost).toBe(0.01);
  });

  it("falls back to the backup model when the chosen one keeps failing", async () => {
    const { chat, calls } = flaky(
      overloaded(),
      overloaded(),
      overloaded(),
      toolReply(),
    );
    const result = await generateTool(
      { mode: "create", prompt: "x", model: "a/opus" },
      { chat, sources, sleep: noSleep, fallbackModel: "a/sonnet" },
    );
    expect(result.tool.manifest.title).toBe("Pulse Check");
    expect(calls).toEqual(["a/opus", "a/opus", "a/opus", "a/sonnet"]);
  });

  it("doesn't retry errors that won't go away (a bad key, no credit)", async () => {
    const { chat, calls } = flaky(
      new OpenRouterError("OpenRouter rejected the API key.", 401),
      toolReply(),
    );
    await expect(
      generateTool(
        { mode: "create", prompt: "x", model: "a/opus" },
        { chat, sources, sleep: noSleep, fallbackModel: "a/sonnet" },
      ),
    ).rejects.toThrow(/rejected/);
    expect(calls).toEqual(["a/opus"]);
  });

  it("stops retrying when the request is cancelled", async () => {
    const controller = new AbortController();
    const { chat, calls } = flaky(overloaded(), toolReply());
    const sleep = async () => {
      controller.abort();
      throw new DOMException("Aborted", "AbortError");
    };
    await expect(
      generateTool(
        { mode: "create", prompt: "x", model: "a/opus" },
        { chat, sources, sleep, signal: controller.signal },
      ),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(calls).toEqual(["a/opus"]);
  });

  it("asks again, more compactly, when the reply hits the output limit", async () => {
    const longReply: CompletionResult = {
      text: "```html\n" + "x".repeat(5000),
      finishReason: "length",
    };
    const { chat } = flaky(longReply, toolReply());
    const seen: CompletionRequest[] = [];
    const recording: ChatModel = {
      complete: (request) => {
        seen.push(request);
        return chat.complete(request);
      },
    };
    const result = await generateTool(
      { mode: "create", prompt: "x", model: "a/opus" },
      { chat: recording, sources, sleep: noSleep },
    );
    expect(result.tool.manifest.title).toBe("Pulse Check");
    const retry = seen[1]!.messages.slice(-2);
    expect(retry[0]!.content).not.toContain("xxxxx"); // the cut-off reply isn't sent back
    expect(String(retry[1]!.content)).toMatch(/more compactly/);
  });

  it("still gives up with a clear message when every attempt hits the output limit", async () => {
    const longReply = (): CompletionResult => ({
      text: "x",
      finishReason: "length",
    });
    const { chat } = flaky(longReply(), longReply());
    await expect(
      generateTool(
        { mode: "create", prompt: "x", model: "a/opus" },
        { chat, sources, sleep: noSleep },
      ),
    ).rejects.toThrow(/ran out of output space/);
  });

  it("sends a truncated script back to the model and accepts the whole file", async () => {
    const truncated = toolReply(
      "Pulse Check",
      "<button id='go'>Go</button>\n<script>\nfunction tick() {\n  if (lab.clock.bpm > 60) {\n    go();\n</script>",
    );
    const { chat } = flaky(truncated, toolReply());
    const seen: CompletionRequest[] = [];
    const recording: ChatModel = {
      complete: (request) => {
        seen.push(request);
        return chat.complete(request);
      },
    };
    const result = await generateTool(
      { mode: "create", prompt: "x", model: "a/opus" },
      { chat: recording, sources, sleep: noSleep },
    );
    expect(result.tool.manifest.title).toBe("Pulse Check");
    expect(String(seen[1]!.messages.at(-1)!.content)).toMatch(/never closed/);
  });
});
