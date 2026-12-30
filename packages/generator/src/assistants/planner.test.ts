import { describe, expect, it } from "vitest";
import type { ChatModel, CompletionRequest } from "../models/openrouter";
import { planPractice } from "./planner";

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
      return { text: replies.shift() ?? "", finishReason: "stop" };
    },
  };
  return { chat, calls };
}

describe("practice planner", () => {
  it("answers with proposals, on the low-cost model by default, with the data in the last message", async () => {
    const reply =
      '```json\n{"reply":"Rest tomorrow.","actions":[{"type":"rest","date":"2026-12-02"}]}\n```';
    const { chat, calls } = scripted(reply);
    const { plan } = await planPractice(
      {
        messages: [
          { role: "user", text: "hi" },
          { role: "assistant", text: "Hello" },
          { role: "user", text: "Plan my week" },
        ],
        context: '{"today":"2026-12-01"}',
      },
      { chat },
    );
    expect(plan).toEqual({
      reply: "Rest tomorrow.",
      actions: [{ type: "rest", date: "2026-12-02", rest: true }],
    });
    expect(calls[0]).toMatchObject({
      model: "anthropic/claude-haiku-5.5",
      effort: "low",
    });
    const last = String(calls[0]!.messages.at(-1)!.content);
    expect(last).toContain("<practice_data>");
    expect(last).toContain("Plan my week");
    expect(calls[0]!.messages).toHaveLength(4); // system, two earlier turns, the new one
  });

  it("sends invalid replies back once, then gives up", async () => {
    const { chat, calls } = scripted(
      '```json\n{"reply":"x","actions":[{"type":"teleport"}]}\n```',
      '```json\n{"reply":"Fixed.","actions":[]}\n```',
    );
    expect(
      (
        await planPractice(
          { messages: [{ role: "user", text: "x" }], context: "{}" },
          { chat },
        )
      ).plan.reply,
    ).toBe("Fixed.");
    expect(String(calls[1]!.messages.at(-1)!.content)).toMatch(/can't be used/);
    await expect(
      planPractice(
        { messages: [{ role: "user", text: "x" }], context: "{}" },
        { chat: scripted("no", "no").chat },
      ),
    ).rejects.toThrow(/still had problems/);
  });
});
