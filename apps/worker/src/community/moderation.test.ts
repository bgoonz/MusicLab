import { describe, expect, it } from "vitest";
import { moderationPrompt, parseVerdict } from "./moderation";

describe("parseVerdict", () => {
  it("reads the model's JSON, even with words around it", () => {
    expect(parseVerdict('{"verdict":"ok","reason":""}')).toEqual({
      verdict: "ok",
      reason: "",
    });
    expect(
      parseVerdict('Sure: {"verdict":"block","reason":"Hateful title."} done'),
    ).toEqual({ verdict: "block", reason: "Hateful title." });
  });
  it("turns anything unreadable into a flag for a person", () => {
    expect(parseVerdict("I think it's fine").verdict).toBe("flag");
    expect(parseVerdict('{"verdict":"maybe"}').verdict).toBe("flag");
  });
});

describe("moderationPrompt", () => {
  it("cuts long input down", () => {
    const [, user] = moderationPrompt({
      title: "t",
      description: "d",
      text: "x".repeat(20_000),
    });
    expect((user!.content as string).length).toBeLessThan(9_000);
  });
});
