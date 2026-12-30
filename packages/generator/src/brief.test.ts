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
import { generateTool } from "./generate";
import type { ChatModel, CompletionRequest } from "./models/openrouter";
import { PICKER_MODEL } from "./models/pick-model";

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
