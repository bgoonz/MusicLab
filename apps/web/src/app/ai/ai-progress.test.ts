import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AUTO_MODEL,
  FINISHING_FREE,
  QUIET_MS,
  clock,
  describeProgress,
  modelFields,
  pickLine,
  choiceFields,
  madeWithOf,
  progressAfter,
  startProgress,
  type AiProgressState,
} from "./ai-progress";

it("knows the Worker's line about finishing for free, word for word, so it is translated", () => {
  const worker = readFileSync(
    new URL("../../../../worker/src/ai/finish-free.ts", import.meta.url),
    "utf8",
  );
  expect(worker).toContain(JSON.stringify(FINISHING_FREE));
});

describe("the gear's choices on a request", () => {
  const all = {
    planModel: "x/y",
    examples: "one",
    promptSize: "short",
  } as const;
  it("sends nothing for someone who never opened it, a saved model and effort included", () => {
    for (const mode of ["create", "refine", "repair"] as const)
      for (const payer of ["key", "credits", "free"] as const)
        expect(choiceFields(mode, {}, payer)).toEqual({});
  });
  it("sends the names chosen for a new tool, and only the instructions' size for a change or fix", () => {
    expect(choiceFields("create", all, "credits")).toEqual(all);
    expect(choiceFields("create", all, "key")).toEqual(all);
    expect(choiceFields("refine", all, "key")).toEqual({ promptSize: "short" });
    expect(choiceFields("repair", all, "key")).toEqual({ promptSize: "short" });
  });
  it("sends no plan model when the plan is skipped, and nothing for free AI", () => {
    expect(choiceFields("create", { ...all, plan: "skip" }, "key")).toEqual({
      plan: "skip",
      examples: "one",
      promptSize: "short",
    });
    expect(choiceFields("create", all, "free")).toEqual({});
  });
  it("keeps with the version only what wasn't the default", () => {
    expect(madeWithOf({}, "auto", "medium", "key")).toBeUndefined();
    expect(madeWithOf({ plan: "skip" }, "x/y", "high", "credits")).toEqual({
      plan: "skip",
      model: "x/y",
      effort: "high",
    });
    expect(madeWithOf({}, "x/y", "high", "free")).toBeUndefined();
  });
});

describe("AI progress line", () => {
  it("keeps a new tool's brief for the Building line, and a new request starts without one", () => {
    const briefed = progressAfter(
      startProgress(0),
      {
        type: "brief",
        brief: { title: "Silent bars", plan: "The click drops out." },
      },
      5,
    );
    expect(briefed.brief).toEqual({
      title: "Silent bars",
      plan: "The click drops out.",
    });
    expect({ ...briefed, ...startProgress(10) }.brief).toBeUndefined();
  });

  it("says it's thinking until characters arrive, then counts them, with the time so far", () => {
    const start = startProgress(1_000);
    expect(describeProgress(start, 1_000).detail).toBe(
      "Thinking before writing · 0:00",
    );
    const writing = progressAfter(
      start,
      { type: "progress", chars: 1_840 },
      43_000,
    );
    expect(describeProgress(writing, 66_000).detail).toBe(
      "1.8k characters written · 1:05",
    );
    expect(clock(3_725_000)).toBe("62:05");
  });

  it("notices calmly when nothing has arrived for a while, and any event clears it", () => {
    const start = startProgress(0);
    expect(describeProgress(start, QUIET_MS - 1).quiet).toBeNull();
    expect(describeProgress(start, QUIET_MS).quiet).toMatch(
      /^Nothing new from the AI for 45 seconds\. .*keep waiting, or cancel/,
    );
    expect(describeProgress(start, 200_000).quiet).toContain("3 minutes");
    // A keep-alive (the same count again) shows it's alive.
    const alive = progressAfter(start, { type: "progress", chars: 0 }, 199_000);
    expect(describeProgress(alive, 200_000).quiet).toBeNull();
  });

  it("keeps the latest status and Auto's pick", () => {
    let state: AiProgressState = progressAfter(
      startProgress(0),
      { type: "status", message: "Choosing a model…" },
      1,
    );
    state = progressAfter(
      state,
      {
        type: "model",
        pick: {
          model: "openai/gpt-6.2-sol",
          reason: "Small change.",
          auto: true,
        },
      },
      2,
    );
    expect(state.message).toBe("Choosing a model…");
    expect(state.pick?.model).toBe("openai/gpt-6.2-sol");
    expect(pickLine(state.pick!, () => "GPT-6.2 Sol")).toBe(
      "Auto chose GPT-6.2 Sol: Small change.",
    );
    expect(
      pickLine(
        { model: "x/y", reason: "", auto: true, fellBack: true },
        () => "Opus",
      ),
    ).toBe("Auto couldn't choose this time, so Opus is used.");
  });

  it("asks for Auto with today's default as the fallback, or names the chosen model", () => {
    expect(modelFields(AUTO_MODEL, "anthropic/claude-opus-5.5")).toEqual({
      model: "anthropic/claude-opus-5.5",
      autoModel: true,
    });
    expect(
      modelFields("openai/gpt-6.2-sol", "anthropic/claude-opus-5.5"),
    ).toEqual({
      model: "openai/gpt-6.2-sol",
    });
  });
});
