import { describe, expect, it } from "vitest";
import {
  AUTO_MODEL,
  QUIET_MS,
  clock,
  describeProgress,
  modelFields,
  pickLine,
  planField,
  progressAfter,
  startProgress,
  type AiProgressState,
} from "./ai-progress";

describe("planField", () => {
  it("sends nothing on Auto, for a change or fix, or for free AI", () => {
    expect(planField("create", "auto", "credits")).toEqual({});
    expect(planField("create", "auto", "key")).toEqual({});
    expect(planField("refine", "x/y", "credits")).toEqual({});
    expect(planField("repair", "x/y", "key")).toEqual({});
    expect(planField("create", "x/y", "free")).toEqual({});
  });
  it("sends the chosen plan model for a new tool on a key or credits", () => {
    expect(planField("create", "x/y", "credits")).toEqual({ planModel: "x/y" });
    expect(planField("create", "x/y", "key")).toEqual({ planModel: "x/y" });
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
