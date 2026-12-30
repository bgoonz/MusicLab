import { describe, expect, it } from "vitest";
import type { ChatModel, CompletionRequest } from "../models/openrouter";
import {
  buildLessonSystemPrompt,
  digestLesson,
  extractJson,
  summarizeTemplates,
} from "./lesson";

const TEMPLATES = [
  {
    file: "interval-ear",
    title: "Interval Ear Trainer",
    description: "Hear two notes, name the interval.",
  },
];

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
          promptTokens: 10,
          completionTokens: 5,
          cachedTokens: 0,
          cost: 0.001,
        },
      };
    },
  };
  return { chat, calls };
}

const digestReply = (
  plan: unknown[] = [
    {
      title: "Hear perfect fifths",
      details: "Ten a day.",
      minutes: 5,
      toolIdea: "Quiz me on fifths vs fourths",
      template: "interval-ear.html",
    },
  ],
) =>
  "Here you go.\n```json\n" +
  JSON.stringify({
    title: "Ear training",
    summary: "We worked on fifths.",
    topics: ["intervals"],
    notes: "## Fifths\n- Sing the bottom note",
    plan,
  }) +
  "\n```";

describe("lesson cleanup", () => {
  it("lists templates by file name without the extension", () => {
    const source = `<script type="application/lab-manifest">{"id":"pulse-check","version":1,"sdkVersion":"0","title":"Pulse","description":"Keeps time.","category":"Metronome"}</script><p></p>`;
    expect(
      summarizeTemplates([
        { file: "pulse.html", source },
        { file: "broken.html", source: "nope" },
      ]),
    ).toEqual([{ file: "pulse", title: "Pulse", description: "Keeps time." }]);
    expect(buildLessonSystemPrompt(TEMPLATES)).toContain(
      "- interval-ear: Interval Ear Trainer.",
    );
  });

  it("reads JSON from a fenced block or bare text", () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Sure: {"a":2} done')).toEqual({ a: 2 });
    expect(extractJson("no json")).toBeNull();
  });

  it("returns notes and a plan, keeping only templates that exist", async () => {
    const { chat, calls } = scripted(
      digestReply([
        {
          title: "Hear perfect fifths",
          toolIdea: "Quiz me",
          template: "interval-ear.html",
        },
        { title: "Scales", template: "made-up" },
      ]),
    );
    const { digest, usage } = await digestLesson(
      { transcript: "um so like the fifth yeah" },
      { chat, templates: TEMPLATES },
    );
    expect(digest.title).toBe("Ear training");
    expect(digest.plan.map((p) => p.template)).toEqual(["interval-ear", null]);
    expect(digest.plan[1]).toMatchObject({
      details: "",
      minutes: null,
      toolIdea: "",
    });
    expect(usage?.cost).toBe(0.001);
    expect(calls[0]).toMatchObject({ effort: "medium" });
    expect(String(calls[0]!.messages[1]!.content)).toContain(
      "um so like the fifth",
    );
  });

  it("sends invalid replies back and gives up after the limit", async () => {
    const { chat, calls } = scripted(
      '```json\n{"title":""}\n```',
      digestReply(),
    );
    const { digest } = await digestLesson(
      { transcript: "x" },
      { chat, templates: TEMPLATES },
    );
    expect(digest.plan).toHaveLength(1);
    expect(String(calls[1]!.messages.at(-1)!.content)).toMatch(/can't be used/);
    await expect(
      digestLesson(
        { transcript: "x" },
        { chat: scripted("nope", "nope").chat, templates: TEMPLATES },
      ),
    ).rejects.toThrow(/after 2 attempts/);
  });
});
