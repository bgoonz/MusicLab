import { describe, expect, it, vi } from "vitest";

// These tests script each model call in order, so they run without the brief (brief.test.ts covers it;
// it is on by default since 11 December).
vi.mock("../brief", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../brief")>()),
  BRIEF_ENABLED: false,
}));
import { generateTool } from "../generate";
import { digestLesson } from "../assistants/lesson";
import {
  ACTIVITY_EVERY_MS,
  progressCallbacks,
  type ChatModel,
  type CompletionRequest,
} from "./openrouter";
import {
  AUTO_CANDIDATES,
  PICKER_EFFORT,
  PICKER_MAX_TOKENS,
  PICKER_MODEL,
  autoCandidates,
  buildPickerMessages,
  parsePick,
  pickForChange,
  pickModel,
  TOOL_AUTO_MODELS,
  toolAutoOptions,
  toolTask,
} from "./pick-model";
import { planPractice } from "../assistants/planner";

const TOOL = `Done.\n\`\`\`html\n<script type="application/lab-manifest">{"id":"x","version":1,"sdkVersion":"0","title":"Drone Lab","category":"Technique","description":"A drone.","instructions":"Play long tones against it."}</script>\n<script>lab.sound.drone(\"A3\")</script>\n\`\`\``;
const usage = (model: string, cost: number) => ({
  model,
  promptTokens: 100,
  completionTokens: 10,
  cachedTokens: 0,
  cost,
});

/** The picker answers first (if asked), then the real request. */
function scripted(pickReply: string | Error, reply = TOOL) {
  const calls: CompletionRequest[] = [];
  const chat: ChatModel = {
    async complete(request) {
      calls.push(request);
      if (
        request.model === PICKER_MODEL &&
        request.effort === PICKER_EFFORT &&
        request.maxTokens === PICKER_MAX_TOKENS
      ) {
        if (pickReply instanceof Error) throw pickReply;
        return {
          text: pickReply,
          finishReason: "stop",
          usage: usage(request.model, 0.004),
        };
      }
      return {
        text: reply,
        finishReason: "stop",
        usage: usage(request.model, 0.05),
      };
    },
  };
  return { chat, calls };
}

describe("Auto model choice", () => {
  it("asks Opus 5.5 at low effort with a short prompt: the task, the request and the models with cost, speed and strengths", () => {
    const [system, user] = buildPickerMessages(
      {
        kind: "change",
        text: "make the buttons bigger",
        facts: ["current tool 12.0k characters"],
      },
      AUTO_CANDIDATES,
    );
    for (const c of AUTO_CANDIDATES)
      expect(system!.content).toContain(
        `${c.id} (${c.name}): ${c.cost}, ${c.speed}; ${c.strengths}`,
      );
    expect(system!.content).toMatch(/quality, speed and cost/);
    expect(user!.content).toContain("Change an existing music-practice tool");
    expect(user!.content).toContain(
      "<request>\nmake the buttons bigger\n</request>",
    );
    expect(user!.content).toContain("current tool 12.0k characters");
    // Short: the whole prompt stays small even for a long request.
    const long = buildPickerMessages(
      { kind: "build", text: "x".repeat(10_000) },
      AUTO_CANDIDATES,
    );
    expect(JSON.stringify(long).length).toBeLessThan(4_000);
  });

  it("never shows the picker the tool's code, only its size", () => {
    const task = toolTask({
      mode: "refine",
      prompt: "slower",
      base: {
        manifest: {
          id: "a",
          title: "A",
          description: "",
          version: 1,
          permissions: [],
        } as never,
        html: "<script>SECRET_CODE</script>",
      },
    });
    expect(JSON.stringify(task)).not.toContain("SECRET_CODE");
    expect(task.kind).toBe("change");
    expect(
      toolTask({
        mode: "create",
        prompt: "a drone",
        images: ["data:image/jpeg;base64,AA=="],
      }).facts,
    ).toContain("1 picture(s) attached");
    expect(
      toolTask({
        mode: "repair",
        base: { manifest: {} as never, html: "" },
        errors: ["boom"],
      }).text,
    ).toContain("boom");
  });

  it("reads one JSON answer naming an offered model, and nothing else", () => {
    expect(
      parsePick(
        '{"model":"openai/gpt-6.2-sol","reason":"A small change; fast and cheap."}',
        AUTO_CANDIDATES,
      ),
    ).toEqual({
      model: "openai/gpt-6.2-sol",
      reason: "A small change; fast and cheap.",
    });
    expect(
      parsePick(
        'Sure!\n```json\n{"model": "anthropic/claude-opus-5.5", "reason": "Complex audio timing."}\n```',
        AUTO_CANDIDATES,
      )?.model,
    ).toBe("anthropic/claude-opus-5.5");
    expect(
      parsePick('{"model":"some/unknown-model","reason":"x"}', AUTO_CANDIDATES),
    ).toBeNull();
    expect(
      parsePick('{"model":"openai/gpt-6.2-sol"}', AUTO_CANDIDATES),
    ).toBeNull();
    expect(
      parsePick(
        '{"model":"openai/gpt-6.2-sol","reason":"  "}',
        AUTO_CANDIDATES,
      ),
    ).toBeNull();
    expect(parsePick("not json {", AUTO_CANDIDATES)).toBeNull();
    expect(
      parsePick(
        '{"model":"openai/gpt-6.2-sol","reason":"ok"}',
        autoCandidates(["anthropic/claude-opus-5.5"]),
      ),
    ).toBeNull();
    expect(
      parsePick(
        `{"model":"openai/gpt-6.2-sol","reason":"${"a ".repeat(200)}"}`,
        AUTO_CANDIDATES,
      )!.reason.length,
    ).toBeLessThanOrEqual(160);
  });

  it("limits the candidates to the models a host allows", () => {
    expect(
      autoCandidates(["openai/gpt-6.2-sol", "nobody/else"]).map((c) => c.id),
    ).toEqual(["openai/gpt-6.2-sol"]);
    expect(autoCandidates()).toBe(AUTO_CANDIDATES);
  });

  it("falls back to the default when the pick fails, answers nonsense or takes too long", async () => {
    const options = {
      candidates: AUTO_CANDIDATES,
      fallback: "anthropic/claude-opus-5.5",
    };
    const failed = await pickModel(
      { kind: "build", text: "x" },
      { ...options, chat: scripted(new Error("down")).chat },
    );
    expect(failed).toMatchObject({
      model: "anthropic/claude-opus-5.5",
      fellBack: true,
      auto: true,
    });
    const nonsense = await pickModel(
      { kind: "build", text: "x" },
      { ...options, chat: scripted("I'd go with GPT").chat },
    );
    expect(nonsense).toMatchObject({
      model: "anthropic/claude-opus-5.5",
      fellBack: true,
    });
    // Its cost still counts.
    expect(nonsense.usage?.cost).toBe(0.004);
    const slow: ChatModel = {
      complete: (request) =>
        new Promise((_resolve, reject) =>
          request.signal?.addEventListener("abort", () =>
            reject(new Error("aborted")),
          ),
        ),
    };
    expect(
      await pickModel(
        { kind: "build", text: "x" },
        { ...options, chat: slow, timeoutMs: 10 },
      ),
    ).toMatchObject({ fellBack: true });
    // Cancelling the request cancels the pick, rather than falling back.
    const cancel = new AbortController();
    const pending = pickModel(
      { kind: "build", text: "x" },
      { ...options, chat: slow, signal: cancel.signal },
    );
    cancel.abort();
    await expect(pending).rejects.toThrow();
  });

  it("builds on the picked model, reports the pick, and counts the pick's cost with the build", async () => {
    const { chat, calls } = scripted(
      '{"model":"anthropic/claude-sonnet-5.5","reason":"A simple tool; Sonnet will do."}',
    );
    const events: unknown[] = [];
    const result = await generateTool(
      {
        mode: "create",
        prompt: "a drone",
        autoModel: true,
        model: "anthropic/claude-opus-5.5",
      },
      {
        chat,
        sources: { reference: "", conventions: "", templates: [] },
        onEvent: (e) => events.push(e),
      },
    );
    expect(calls.map((c) => c.model)).toEqual([
      PICKER_MODEL,
      "anthropic/claude-sonnet-5.5",
    ]);
    expect(events).toContainEqual({
      type: "model",
      pick: {
        model: "anthropic/claude-sonnet-5.5",
        reason: "A simple tool; Sonnet will do.",
        auto: true,
      },
    });
    expect(result.model).toBe("anthropic/claude-sonnet-5.5");
    expect(result.usage?.cost).toBeCloseTo(0.054);
    // The summed usage names both models that were paid for: the picker's and the build's.
    expect(result.usage?.model).toBe(
      "anthropic/claude-opus-5.5 + anthropic/claude-sonnet-5.5",
    );
    // The build call keeps to the provider holding the prompt's cache; the picker's prompt is tiny.
    expect(calls[0]!.sessionId).toBeUndefined();
    expect(calls[1]!.sessionId).toMatch(
      /^practice-lab-build:lean-v1:[0-9a-f]{16}$/,
    );
  });

  it("offers a tool request only Sonnet 5.5 and Opus 5.5, whatever else the host allows (11 December)", async () => {
    const offered = scripted(
      '{"model":"openai/gpt-6.2-sol","reason":"The fastest will do."}',
    );
    const result = await generateTool(
      {
        mode: "create",
        prompt: "a loud drone",
        autoModel: true,
        model: "anthropic/claude-opus-5.5",
      },
      {
        chat: offered.chat,
        sources: { reference: "", conventions: "", templates: [] },
        auto: { candidates: AUTO_CANDIDATES },
        brief: false,
      },
    );
    const prompt = JSON.stringify(offered.calls[0]!.messages);
    expect(prompt).toContain("anthropic/claude-sonnet-5.5");
    expect(prompt).toContain("anthropic/claude-opus-5.5");
    for (const other of [
      "openai/gpt-6.2-sol",
      "moonshotai/kimi-k3",
      "anthropic/claude-haiku-5.5",
      "deepseek/deepseek-v4.1-flash",
    ])
      expect(prompt).not.toContain(other);
    // A pick outside the two isn't taken: the request's own model is used.
    expect(result.model).toBe("anthropic/claude-opus-5.5");
    expect(toolAutoOptions(false)).toBe(false);
    expect(
      (
        toolAutoOptions(undefined) as { candidates: { id: string }[] }
      ).candidates
        .map((c) => c.id)
        .sort(),
    ).toEqual([...TOOL_AUTO_MODELS].sort());
  });

  it("chooses for a change or fix by rule, without asking a model first", async () => {
    const base = {
      manifest: {
        id: "drone-lab",
        version: 1,
        sdkVersion: "0" as const,
        title: "Drone Lab",
        description: "A drone.",
        category: "Technique" as const,
        permissions: [],
      },
      html: '<script>lab.sound.drone("A3")</script>',
    };
    const small = {
      mode: "refine" as const,
      prompt: "make it louder",
      base,
      autoModel: true,
    };
    const { chat, calls } = scripted("unused");
    const events: { type: string }[] = [];
    const result = await generateTool(small, {
      chat,
      sources: { reference: "", conventions: "", templates: [] },
      onEvent: (e) => events.push(e),
    });
    expect(calls.map((c) => c.model)).toEqual(["anthropic/claude-sonnet-5.5"]);
    expect(result.model).toBe("anthropic/claude-sonnet-5.5");
    expect(events.filter((e) => e.type === "model")).toHaveLength(1);

    const pick = (r: Parameters<typeof pickForChange>[0]) =>
      pickForChange(r, AUTO_CANDIDATES, "x/fallback").model;
    const picture = { mediaType: "image/png", data: "AAAA" };
    expect(
      pick({ ...small, images: [picture] } as unknown as Parameters<
        typeof pickForChange
      >[0]),
    ).toBe("anthropic/claude-opus-5.5");
    expect(pick({ ...small, prompt: "and also ".repeat(80) })).toBe(
      "anthropic/claude-opus-5.5",
    );
    expect(pick({ mode: "repair", base, errors: ["x is not defined"] })).toBe(
      "anthropic/claude-sonnet-5.5",
    );
    // A host that allows only one other model, still with no call to pick: Opus makes the small change. One
    // Auto never builds with (TOOL_AUTO_MODELS) isn't used; the host's default is.
    for (const [allowed, used] of [
      ["anthropic/claude-opus-5.5", "anthropic/claude-opus-5.5"],
      ["moonshotai/kimi-k3", "x/fallback"],
    ] as const) {
      const only = scripted("unused");
      await generateTool(small, {
        chat: only.chat,
        sources: { reference: "", conventions: "", templates: [] },
        auto: { candidates: autoCandidates([allowed]), fallback: "x/fallback" },
      });
      expect(only.calls.map((c) => c.model)).toEqual([used]);
    }
    // A host that allows neither keeps its own default.
    expect(pickForChange(small, [], "x/fallback").model).toBe("x/fallback");
  });

  it("uses the request's model as the fallback, and skips Auto where the host fixes the model", async () => {
    const failing = scripted(new Error("down"));
    await generateTool(
      {
        mode: "create",
        prompt: "a drone",
        autoModel: true,
        model: "moonshotai/kimi-k3",
      },
      {
        chat: failing.chat,
        sources: { reference: "", conventions: "", templates: [] },
      },
    );
    expect(failing.calls.at(-1)!.model).toBe("moonshotai/kimi-k3");

    const fixed = scripted('{"model":"openai/gpt-6.2-sol","reason":"x"}');
    await generateTool(
      {
        mode: "create",
        prompt: "a drone",
        autoModel: true,
        model: "anthropic/claude-opus-5.5",
      },
      {
        chat: fixed.chat,
        sources: { reference: "", conventions: "", templates: [] },
        auto: false,
      },
    );
    expect(fixed.calls.map((c) => c.model)).toEqual([
      "anthropic/claude-opus-5.5",
    ]);

    const chosen = scripted("unused");
    await generateTool(
      { mode: "create", prompt: "a drone", model: "moonshotai/kimi-k3" },
      {
        chat: chosen.chat,
        sources: { reference: "", conventions: "", templates: [] },
      },
    );
    expect(chosen.calls.map((c) => c.model)).toEqual(["moonshotai/kimi-k3"]);
  });

  it("picks for lesson notes and the planner too", async () => {
    const lesson = scripted(
      '{"model":"anthropic/claude-haiku-5.5","reason":"Short notes."}',
      '{"title":"T","summary":"s","notes":"n","plan":[]}',
    );
    await digestLesson(
      { transcript: "We worked on fifths.", autoModel: true },
      { chat: lesson.chat, templates: [] },
    ).catch(() => {});
    expect(lesson.calls[0]!.model).toBe(PICKER_MODEL);
    expect(lesson.calls[1]!.model).toBe("anthropic/claude-haiku-5.5");
    expect(String(lesson.calls[0]!.messages[1]!.content)).toContain(
      "Clean up a lesson transcript",
    );

    const plan = scripted(
      '{"model":"deepseek/deepseek-v4.1-flash","reason":"A quick plan."}',
      '{"reply":"Rest.","actions":[]}',
    );
    const events: { type: string }[] = [];
    await planPractice(
      {
        messages: [{ role: "user", text: "Plan my week" }],
        context: "{}",
        autoModel: true,
      },
      { chat: plan.chat, onEvent: (e) => events.push(e) },
    );
    expect(plan.calls.map((c) => c.model)).toEqual([
      PICKER_MODEL,
      "deepseek/deepseek-v4.1-flash",
    ]);
    expect(events.some((e) => e.type === "model")).toBe(true);
  });
});

describe("progress while the model thinks", () => {
  it("repeats the character count every few seconds when only keep-alives arrive", () => {
    let now = 0;
    const reports: number[] = [];
    const p = progressCallbacks(
      (chars) => reports.push(chars),
      () => now,
    );
    now = 1_000;
    p.onActivity();
    expect(reports).toEqual([]);
    now = ACTIVITY_EVERY_MS;
    p.onActivity();
    expect(reports).toEqual([0]);
    p.onText(1_840);
    expect(reports).toEqual([0, 1_840]);
    now += 1_000;
    p.onActivity();
    expect(reports).toEqual([0, 1_840]);
    now += ACTIVITY_EVERY_MS;
    p.onActivity();
    expect(reports).toEqual([0, 1_840, 1_840]);
  });
});
