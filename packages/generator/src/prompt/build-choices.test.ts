// Every combination the gear beside Build offers (prompt size, examples, plan or not), with the real reference
// and templates and no AI call: the prompt builds, carries what was chosen, and is never bigger than the
// default's largest, so the hold a paid build already makes covers the dearest one.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { EXAMPLE_CHOICES, PROMPT_SIZES } from "@practice-lab/protocol";
import { BRIEF_MAX_TOKENS, BRIEF_MOST_USD, buildBriefMessages } from "../brief";
import { generateTool } from "../generate";
import {
  EXAMPLE_COUNT,
  LEAN_EXAMPLE_CHARS,
  leanCore,
  splitReference,
} from "./lean-prompt";
import type {
  ChatMessage,
  ChatModel,
  CompletionRequest,
} from "../models/openrouter";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const read = (dir: string) =>
  readdirSync(`${root}${dir}`)
    .filter((file) => file.endsWith(".html"))
    .map((file) => ({
      file,
      source: readFileSync(`${root}${dir}/${file}`, "utf8"),
    }));
const sources = {
  reference: readFileSync(`${root}packages/sdk/REFERENCE.md`, "utf8"),
  conventions: readFileSync(`${root}templates/README.md`, "utf8"),
  templates: read("templates"),
  examples: read("packages/generator/examples"),
};
const TOOL = `\`\`\`html\n${sources.templates.find((t) => t.file === "gap-click-ramp.html")!.source}\n\`\`\``;
const BRIEF = JSON.stringify({
  title: "Silent bars",
  plan: "The click drops out.",
  capabilities: ["lab.clock", "lab.mic"],
  examples: ["gap-click-ramp.html", "sing-back.html", "looper.html"],
  design: "One button.",
  hard: false,
  reason: "Simple.",
});
const PROMPTS = [
  "silent bars",
  "help me",
  "jazz guitar chords over a bossa backing track, record myself, read the staff and quiz me on the voicings",
];
/** The smallest context window among the models offered, and what a build may write (PAID_MAX_TOKENS). */
const SMALLEST_CONTEXT = 200_000;
const OUTPUT = 32_000;

const sizeOf = (messages: ChatMessage[]) =>
  messages.reduce(
    (n, m) =>
      n +
      (typeof m.content === "string"
        ? m.content.length
        : m.content.reduce(
            (k, p) => k + (p.type === "text" ? p.text.length : 0),
            0,
          )),
    0,
  );

async function build(choices: Record<string, string>, prompt: string) {
  const calls: CompletionRequest[] = [];
  const chat: ChatModel = {
    async complete(request) {
      calls.push(request);
      const plan = String(request.messages[0]!.content).startsWith("You plan");
      return { text: plan ? BRIEF : TOOL, finishReason: "stop" };
    },
  };
  await generateTool(
    { mode: "create", prompt, autoModel: true, ...choices },
    { chat, sources, brief: true, nameCheck: false },
  );
  return calls;
}

const combinations = [undefined, ...PROMPT_SIZES].flatMap((promptSize) =>
  [undefined, ...EXAMPLE_CHOICES].flatMap((examples) =>
    [undefined, "skip"].map((plan) => ({
      ...(promptSize ? { promptSize } : {}),
      ...(examples ? { examples } : {}),
      ...(plan ? { plan } : {}),
    })),
  ),
);

/** The most the default prompt can come to: everything in the reference, and examples up to their limit. */
const biggest =
  sources.reference.length +
  sources.conventions.length +
  LEAN_EXAMPLE_CHARS +
  20_000;

describe("the gear's choices", () => {
  it.each(combinations)("build and fit: %j", async (choices) => {
    for (const prompt of PROMPTS) {
      const calls = await build(choices, prompt);
      // The plan's call, unless it is skipped, then one build call and nothing else.
      expect(calls).toHaveLength("plan" in choices ? 1 : 2);
      const { messages } = calls.at(-1)!;
      const text = JSON.stringify(messages);
      const shown = text.split("<template file=").length - 1;
      if ("examples" in choices)
        expect(shown).toBeLessThanOrEqual(EXAMPLE_COUNT[choices.examples!]);
      else expect(shown).toBeGreaterThan(0);
      if ("examples" in choices && choices.examples !== "none")
        expect(shown).toBeGreaterThan(0);
      expect(text.includes("<brief>")).toBe(!("plan" in choices));
      expect(sizeOf(messages)).toBeLessThan(biggest);
      // Three characters a token is cautious for code and prose.
      expect(sizeOf(messages) / 3 + OUTPUT).toBeLessThan(SMALLEST_CONTEXT);
    }
  });

  it("each do something: shorter is shorter, and the examples are as many as asked for", async () => {
    const size = async (choices: Record<string, string>) =>
      sizeOf((await build(choices, "silent bars")).at(-1)!.messages);
    expect(await size({ promptSize: "short" })).toBeLessThan(await size({}));
    const shown = async (examples: string) =>
      JSON.stringify(
        (await build({ examples }, "silent bars")).at(-1)!.messages,
      ).split("<template file=").length - 1;
    expect(await Promise.all(EXAMPLE_CHOICES.map(shown))).toEqual([0, 1, 2, 3]);
  });

  it("left alone, send the same words as a request that has never heard of them", async () => {
    const [plan, tool] = await build({}, "silent bars");
    const again = await build(
      {
        planModel: undefined,
        promptSize: undefined,
        examples: undefined,
        plan: undefined,
      } as never,
      "silent bars",
    );
    expect(again.map((c) => c.messages)).toEqual([
      plan!.messages,
      tool!.messages,
    ]);
    expect(plan!.mostUsd).toBe(BRIEF_MOST_USD);
    expect(JSON.stringify(tool!.messages)).toContain(
      JSON.stringify(leanCore(sources.reference).slice(0, 2_000)).slice(1, -1),
    );
    expect(splitReference(sources.reference).length).toBeGreaterThan(10);
  });

  it("count a stopped plan at no less than it can cost on the dearest model offered", () => {
    // Claude Fable 5.2: $8 in and $40 out for a million tokens, a cache write a quarter more.
    const messages = buildBriefMessages(
      {
        mode: "create",
        prompt: "x".repeat(4_000),
        lesson: "x".repeat(3_000),
        about: "x".repeat(600),
      },
      sources,
    );
    const most =
      (sizeOf(messages) / 3) * (10 / 1e6) + BRIEF_MAX_TOKENS * (40 / 1e6);
    expect(most).toBeLessThan(BRIEF_MOST_USD);
  });
});
