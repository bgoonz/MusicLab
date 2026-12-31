// The brief (brief.ts): a new tool's plan before it is written, replacing Auto's pick when it's on.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { GenerateEvent } from "@practice-lab/protocol";
import {
  BRIEF_ENABLED,
  BRIEF_MODEL,
  buildBriefMessages,
  parseBrief,
} from "./brief";
import { generateTool, type GenerateResult } from "./generate";
import {
  OpenRouterError,
  type ChatModel,
  type CompletionRequest,
} from "./models/openrouter";
import { PICKER_MODEL, autoCandidates } from "./models/pick-model";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const reference = readFileSync(`${root}packages/sdk/REFERENCE.md`, "utf8");
const templates = readdirSync(`${root}templates`)
  .filter((file) => file.endsWith(".html"))
  .map((file) => ({
    file,
    source: readFileSync(`${root}templates/${file}`, "utf8"),
  }));
const sources = { reference, conventions: "# Templates", templates };

const BRIEF = JSON.stringify({
  title: "Silent-bar timing drill",
  plan: "The click drops out for two bars, then says if you drifted.",
  capabilities: [
    "lab.clock",
    "lab.score",
    "<lab-beats>",
    "lab.fake",
    "lab.clock.every",
  ],
  examples: ["groove-pads", "templates/standard-metronome.html", "nope.html"],
  design:
    "Start at 70 BPM. Two bars on, two off. Score each tap early or late.",
  hard: false,
  reason: "A focused timing tool.",
  template: "standard-metronome.html",
});
const TOOL = `Done.\n\`\`\`html\n<script type="application/lab-manifest">{"id":"x","version":1,"sdkVersion":"0","title":"Drift","category":"Rhythm","description":"d","instructions":"i"}</script>\n<script>lab.clock.bpm = 70;</script>\n\`\`\``;

function scripted(briefReply: string | Error | "slow") {
  const calls: CompletionRequest[] = [];
  const chat: ChatModel = {
    async complete(request) {
      calls.push(request);
      const isBrief = String(request.messages[0]?.content).startsWith(
        "You plan a music-practice tool",
      );
      if (isBrief) {
        if (briefReply instanceof Error) throw briefReply;
        if (briefReply === "slow")
          await new Promise((resolve, reject) =>
            request.signal?.addEventListener("abort", () =>
              reject(new DOMException("Aborted", "AbortError")),
            ),
          );
        return {
          text: briefReply as string,
          finishReason: "stop",
          usage: {
            model: request.model,
            promptTokens: 4000,
            completionTokens: 300,
            cachedTokens: 0,
            cost: 0.011,
          },
        };
      }
      return {
        text: TOOL,
        finishReason: "stop",
        usage: {
          model: request.model,
          promptTokens: 80000,
          completionTokens: 5000,
          cachedTokens: 0,
          cost: 0.2,
        },
      };
    },
  };
  return { chat, calls };
}

describe("the brief", () => {
  it("reads one JSON plan, keeping only real SDK parts and real templates", () => {
    expect(parseBrief(BRIEF, templates)).toEqual({
      title: "Silent-bar timing drill",
      plan: "The click drops out for two bars, then says if you drifted.",
      capabilities: ["lab.clock", "lab.score", "lab-beats"],
      examples: ["groove-pads.html", "standard-metronome.html"],
      design:
        "Start at 70 BPM. Two bars on, two off. Score each tap early or late.",
      hard: false,
      reason: "A focused timing tool.",
      template: "standard-metronome.html",
    });
    expect(parseBrief("no plan", templates)).toBeNull();
    expect(parseBrief('{"plan":"no title"}', templates)).toBeNull();
    expect(
      parseBrief('{"title":"T","plan":"P","template":null}', templates),
    ).toMatchObject({
      examples: [],
      hard: false,
    });
  });

  it("sees the request, the capability list and a line per template, never the pictures", () => {
    const [system, user] = buildBriefMessages(
      {
        mode: "create",
        prompt: "a drone",
        images: ["data:image/jpeg;base64,xyz"],
      },
      sources,
    );
    expect(system!.content).toContain("What the SDK gives you");
    expect(system!.content).toContain(
      "- standard-metronome.html: Standard Metronome.",
    );
    expect(user!.content).toContain("<request>\na drone\n</request>");
    expect(user!.content).toContain("1 picture(s) attached");
    expect(user!.content).not.toContain("base64");
  });

  it("is on (switched on after run 2, 11 December)", () => {
    expect(BRIEF_ENABLED).toBe(true);
  });

  it("plans first on Auto, picks the writer from it, and hands the plan to the writer", async () => {
    const { chat, calls } = scripted(BRIEF);
    const events: GenerateEvent[] = [];
    const result = await generateTool(
      {
        mode: "create",
        prompt: "silent bars",
        autoModel: true,
        model: "anthropic/claude-opus-5.5",
      },
      {
        chat,
        sources,
        brief: true,
        promptVariant: "lean-v1",
        onEvent: (e) => events.push(e),
      },
    );
    expect(calls.map((c) => c.model)).toEqual([
      BRIEF_MODEL,
      "anthropic/claude-sonnet-5.5",
    ]);
    expect(
      calls.some((c) => c.model === PICKER_MODEL && c.effort === "low"),
    ).toBe(false);
    expect(events).toContainEqual({
      type: "brief",
      brief: {
        title: "Silent-bar timing drill",
        plan: "The click drops out for two bars, then says if you drifted.",
        template: "standard-metronome.html",
      },
    });
    expect(events).toContainEqual({
      type: "model",
      pick: {
        model: "anthropic/claude-sonnet-5.5",
        reason: "A focused timing tool.",
        auto: true,
      },
    });
    const writer = JSON.stringify(calls[1]!.messages);
    expect(writer).toContain("<brief>");
    expect(writer).toContain("Two bars on, two off.");
    // The brief's examples lead the lean block.
    expect(result.prompt?.picked?.[0]).toBe("groove-pads.html");
    expect(result.usage?.cost).toBeCloseTo(0.211);
    expect(result.attempts?.map((a) => [a.role, a.outcome])).toEqual([
      ["brief", "valid"],
      ["first", "valid"],
    ]);
  });

  it("sends a hard build to Opus, and keeps a model the host fixed", async () => {
    const hard = scripted(
      JSON.stringify({ ...JSON.parse(BRIEF), hard: true, reason: "" }),
    );
    await generateTool(
      { mode: "create", prompt: "a looper", autoModel: true },
      { chat: hard.chat, sources, brief: true },
    );
    expect(hard.calls.at(-1)!.model).toBe("anthropic/claude-opus-5.5");

    const fixed = scripted(BRIEF);
    await generateTool(
      {
        mode: "create",
        prompt: "silent bars",
        autoModel: true,
        model: "anthropic/claude-opus-5.5",
      },
      { chat: fixed.chat, sources, brief: true, auto: false },
    );
    expect(fixed.calls.map((c) => c.model)).toEqual([
      BRIEF_MODEL,
      "anthropic/claude-opus-5.5",
    ]);
    expect(JSON.stringify(fixed.calls[1]!.messages)).toContain("<brief>");
  });

  describe("Opus 5.6 for a hard new tool", () => {
    const OPUS_56 = "anthropic/claude-opus-5.6";
    const OPUS_55 = "anthropic/claude-opus-5.5";
    const plan = (extra: object) =>
      JSON.stringify({ ...JSON.parse(BRIEF), hard: true, ...extra });
    /** Builds on Auto from this plan; `fail` answers a writer's call with an error instead. */
    const build = async (
      extra: object,
      options: Partial<Parameters<typeof generateTool>[1]> = {},
      fail: (model: string) => Error | undefined = () => undefined,
      request: object = {},
    ) => {
      const { chat, calls } = scripted(plan(extra));
      const events: GenerateEvent[] = [];
      const waits: number[] = [];
      const run = generateTool(
        {
          mode: "create",
          prompt: "a looper",
          autoModel: true,
          model: OPUS_55,
          ...request,
        },
        {
          chat: {
            async complete(call) {
              const planning = calls.length === 0;
              const result = await chat.complete(call);
              const error = planning ? undefined : fail(call.model);
              if (error) throw error;
              return result;
            },
          },
          sources,
          brief: true,
          sleep: async (ms) => void waits.push(ms),
          onEvent: (e) => events.push(e),
          ...options,
        },
      );
      const result = await run.catch((error: Error) => error);
      return {
        result,
        waits,
        writers: calls.slice(1).map((c) => c.model),
        shown: events.flatMap((e) => (e.type === "model" ? [e.pick] : [])),
      };
    };

    it("offers both by id, with the price they share", () => {
      const system = String(
        buildBriefMessages({ mode: "create", prompt: "a drone" }, sources)[0]!
          .content,
      );
      expect(system).toContain(`- ${OPUS_56}: scores clearly higher`);
      expect(system).toContain(`- ${OPUS_55}: `);
      expect(system).toContain("$4 in, $20 out per million tokens");
      expect(system).toContain("hasn't been measured");
    });

    it("takes the one the plan names, and today's choice for none or another", async () => {
      expect((await build({ model: OPUS_56 })).writers).toEqual([OPUS_56]);
      expect((await build({ model: OPUS_55 })).writers).toEqual([OPUS_55]);
      for (const model of [undefined, null, 5, "anthropic/claude-fable-5.2"])
        expect((await build({ model })).writers).toEqual([OPUS_55]);
      expect((await build({ model: OPUS_56, hard: false })).writers).toEqual([
        "anthropic/claude-sonnet-5.5",
      ]);
    });

    it("needs the host to allow it", async () => {
      const candidates = autoCandidates([OPUS_55]);
      for (const auto of [{ candidates }, { candidates, allowed: [OPUS_55] }])
        expect((await build({ model: OPUS_56 }, { auto })).writers).toEqual([
          OPUS_55,
        ]);
      const allowed = [OPUS_55, OPUS_56];
      expect(
        (await build({ model: OPUS_56 }, { auto: { candidates, allowed } }))
          .writers,
      ).toEqual([OPUS_56]);
    });

    it("goes on with Opus 5.5, at once and by name, when 5.6 is refused or its service fails", async () => {
      const noZeroRetention = new OpenRouterError(
        "OpenRouter error 404: No endpoints found matching your data policy",
        404,
      );
      const down = new OpenRouterError("Overloaded", 503);
      const dropped = new OpenRouterError("Dropped", undefined, true);
      for (const error of [noZeroRetention, down, dropped]) {
        const { result, writers, waits, shown } = await build(
          { model: OPUS_56 },
          { fallbackModel: "anthropic/claude-sonnet-5.5" },
          (model) => (model === OPUS_56 ? error : undefined),
        );
        expect(writers).toEqual([OPUS_56, OPUS_55]);
        expect(waits).toEqual([]);
        expect(shown.map((pick) => pick.model)).toEqual([OPUS_56, OPUS_55]);
        expect(shown[1]!.reason).toContain("Opus 5.5 writes it");
        expect(result).toMatchObject({ model: OPUS_55 });
        // The plan and one build, nothing for the refused call.
        expect((result as GenerateResult).usage?.cost).toBeCloseTo(0.211);
      }
    });

    it("still has the host's backup when both fail, and shows its name", async () => {
      const { result, shown } = await build(
        { model: OPUS_56 },
        { fallbackModel: "anthropic/claude-sonnet-5.5" },
        (model) =>
          model.includes("opus") ? new OpenRouterError("Down", 503) : undefined,
      );
      expect(result).toMatchObject({ model: "anthropic/claude-sonnet-5.5" });
      expect(shown.at(-1)!.model).toBe("anthropic/claude-sonnet-5.5");
    });

    it("doesn't try another model for a bad key, no credit, a limit or a content refusal", async () => {
      for (const error of [
        new OpenRouterError("Bad key", 401),
        new OpenRouterError("No credit", 402),
        new OpenRouterError("Key limit exceeded", 403),
        new OpenRouterError("Refused", 403, undefined, { reasons: ["x"] }),
      ]) {
        const { result, writers } = await build(
          { model: OPUS_56 },
          {},
          () => error,
        );
        expect(result).toBe(error);
        expect(writers).toEqual([OPUS_56]);
      }
    });

    it("has the same stand-in when a build that ran short of credit carries on", async () => {
      const { chat, calls } = scripted(BRIEF);
      const result = await generateTool(
        { mode: "create", prompt: "a looper", autoModel: true, model: OPUS_55 },
        {
          chat: {
            async complete(call) {
              const answer = await chat.complete(call);
              if (call.model === OPUS_56)
                throw new OpenRouterError("No endpoints", 404);
              return answer;
            },
          },
          sources,
          resumeFrom: { text: "half", problems: ["no file"], model: OPUS_56 },
        },
      );
      expect(calls.map((c) => c.model)).toEqual([OPUS_56, OPUS_55]);
      expect(result.model).toBe(OPUS_55);
    });

    it("leaves a model chosen by name alone, also when it is refused", async () => {
      const refused = new OpenRouterError("No endpoints", 404);
      const { result, writers, shown } = await build(
        { model: OPUS_55 },
        {},
        () => refused,
        { autoModel: false, model: OPUS_56 },
      );
      expect(result).toBe(refused);
      expect(writers).toEqual([OPUS_56]);
      expect(shown).toEqual([]);
    });
  });

  it("plans with the model someone chose, and leaves the build to Auto; without one nothing changes", async () => {
    const run = async (planModel?: string) => {
      const { chat, calls } = scripted(BRIEF);
      await generateTool(
        {
          mode: "create",
          prompt: "silent bars",
          autoModel: true,
          model: "anthropic/claude-opus-5.5",
          ...(planModel ? { planModel } : {}),
        },
        { chat, sources, brief: true },
      );
      return calls;
    };
    const auto = await run();
    expect(auto.map((c) => [c.model, c.effort])).toEqual([
      ["anthropic/claude-sonnet-5.5", "low"],
      ["anthropic/claude-sonnet-5.5", "medium"],
    ]);
    const chosen = await run("anthropic/claude-haiku-5.5");
    expect(chosen.map((c) => c.model)).toEqual([
      "anthropic/claude-haiku-5.5",
      "anthropic/claude-sonnet-5.5",
    ]);
    // Only who plans differs: the same words go to both steps.
    expect(chosen.map((c) => c.messages)).toEqual(auto.map((c) => c.messages));
  });

  it("keeps planning with Sonnet when only the build model was chosen", async () => {
    const { chat, calls } = scripted(BRIEF);
    await generateTool(
      {
        mode: "create",
        prompt: "silent bars",
        model: "openai/gpt-6.2-sol",
      },
      { chat, sources, brief: true },
    );
    expect(calls.map((c) => c.model)).toEqual([
      BRIEF_MODEL,
      "openai/gpt-6.2-sol",
    ]);
  });

  it("builds without a plan when a chosen plan model fails or is slow", async () => {
    for (const reply of [new Error("down"), "not json", "slow"] as const) {
      const { chat, calls } = scripted(reply);
      const result = await generateTool(
        {
          mode: "create",
          prompt: "silent bars",
          planModel: "anthropic/claude-fable-5.2",
          model: "anthropic/claude-haiku-5.5",
        },
        { chat, sources, brief: true, briefTimeoutMs: 50 },
      );
      expect(calls.map((c) => c.model)).toEqual([
        "anthropic/claude-fable-5.2",
        "anthropic/claude-haiku-5.5",
      ]);
      expect(result.tool.manifest.title).toBe("Drift");
    }
  });

  it("goes on without a plan when the brief fails or is slow, on the default model and without a second wait", async () => {
    for (const reply of [new Error("down"), "not json", "slow"] as const) {
      const { chat, calls } = scripted(reply);
      const events: GenerateEvent[] = [];
      await generateTool(
        {
          mode: "create",
          prompt: "silent bars",
          autoModel: true,
          model: "anthropic/claude-opus-5.5",
        },
        {
          chat,
          sources,
          brief: true,
          briefTimeoutMs: 50,
          onEvent: (e) => events.push(e),
        },
      );
      expect(calls).toHaveLength(2);
      expect(calls[1]!.model).toBe("anthropic/claude-opus-5.5");
      expect(JSON.stringify(calls[1]!.messages)).not.toContain("<brief>");
      expect(events.some((e) => e.type === "brief")).toBe(false);
      expect(events).toContainEqual(
        expect.objectContaining({
          type: "model",
          pick: expect.objectContaining({ fellBack: true }),
        }),
      );
    }
  });

  it("runs only for new tools", async () => {
    const { chat, calls } = scripted(BRIEF);
    await generateTool(
      {
        mode: "refine",
        prompt: "slower",
        base: {
          manifest: {
            id: "drift",
            version: 1,
            sdkVersion: "0",
            title: "Drift",
            description: "d",
            category: "Rhythm",
            permissions: [],
          },
          html: "<script>lab.clock.bpm = 70;</script>",
        },
        model: "anthropic/claude-sonnet-5.5",
      },
      { chat, sources, brief: true },
    );
    expect(calls).toHaveLength(1);
  });
});
