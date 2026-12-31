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
  withThoughts,
  type AiProgressState,
} from "./ai-progress";
import { nextThought } from "./Thinking";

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

describe("what the AI is thinking", () => {
  const thought = (text: string, lang = "en") => ({
    type: "thinking" as const,
    text,
    lang: lang as "en",
  });
  const texts = (state: AiProgressState) => state.thoughts?.map((t) => t.text);

  it("is kept in order, once each, only the last few, and a new request starts without", () => {
    let state: AiProgressState = startProgress(0);
    for (const n of [1, 2, 2, 3, 4, 5, 6, 7, 8])
      state = progressAfter(state, thought(`Thought ${n}.`), 1);
    expect(texts(state)).toEqual(
      [3, 4, 5, 6, 7, 8].map((n) => `Thought ${n}.`),
    );
    expect(state.lastEventAt).toBe(1);
    expect({ ...state, ...startProgress(2) }.thoughts).toBeUndefined();
  });

  it("is in English or the app's language, and nothing new leaves the state as it was", () => {
    const state = withThoughts<AiProgressState>({}, [
      thought("Hello."),
      thought("Bonjour.", "fr"),
    ]);
    expect(texts(state)).toEqual(["Hello."]);
    expect(withThoughts(state, [thought("Hello.")])).toBe(state);
    const none: AiProgressState = {};
    expect(withThoughts(none, [thought("Hallo.", "de")])).toBe(none);
  });

  it("is shown one after another, skipping old ones when the page fell behind", () => {
    const all = [1, 2, 3, 4, 5].map((n) => ({
      n,
      text: `${n}`,
      lang: "en" as const,
    }));
    expect(nextThought([], null)).toBeUndefined();
    expect(nextThought(all.slice(0, 2), null)?.n).toBe(1);
    expect(nextThought(all.slice(0, 2), all[0]!)?.n).toBe(2);
    expect(nextThought(all, all[0]!)?.n).toBe(3);
    expect(nextThought(all, all[4]!)).toBeUndefined();
  });
});
