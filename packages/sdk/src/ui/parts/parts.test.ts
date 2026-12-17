import { describe, expect, it, vi } from "vitest";
import {
  ANSWER_WORDS,
  answerText,
  createAnswer,
  resultText,
  showAnswer,
} from "./answer";
import {
  createProgressCount,
  modeValue,
  parseModes,
  parseStats,
  playWords,
} from "./model";

vi.mock("../announce", () => ({ announce: vi.fn() }));

describe("answer words (lab.answer)", () => {
  it("says Correct, or Not quite with the answer", () => {
    expect(answerText(true)).toBe("Correct");
    expect(answerText(true, "C major")).toBe("Correct");
    expect(answerText(false, "a minor 3rd")).toBe(
      "Not quite. It's a minor 3rd.",
    );
    expect(answerText(false, "  G7.  ")).toBe("Not quite. It's G7.");
    expect(answerText(false, 5)).toBe("Not quite. It's 5.");
    expect(answerText(false)).toBe("Not quite.");
    expect(answerText(false, "")).toBe("Not quite.");
    expect(answerText(false, null)).toBe("Not quite.");
  });

  it("never uses the banned words", () => {
    for (const text of [
      answerText(true),
      answerText(false, "x"),
      ...Object.values(ANSWER_WORDS),
    ])
      expect(text).not.toMatch(/\b(wrong|incorrect)\b/i);
    expect(ANSWER_WORDS).toEqual({
      correct: "Correct",
      notQuite: "Not quite.",
      next: "Next",
      again: "Again",
    });
  });

  it("gives a run's result", () => {
    expect(resultText(8, 10)).toBe("8 of 10 correct.");
    expect(resultText(0, 0)).toBe("0 of 0 correct.");
    expect(resultText(3, 1)).toBe("3 of 3 correct.");
    expect(resultText(-1, Number.NaN)).toBe("0 of 0 correct.");
  });

  it("shows an answer in a feedback line, coloured", async () => {
    const { announce } = await import("../announce");
    const classes = new Set<string>(["lab-feedback", "lab-bad"]);
    const line = {
      textContent: "",
      classList: {
        toggle: (name: string, on: boolean) =>
          on ? classes.add(name) : classes.delete(name),
      },
    } as unknown as Element;
    expect(showAnswer(line, true)).toBe("Correct");
    expect(line.textContent).toBe("Correct");
    expect([...classes].sort()).toEqual(["lab-feedback", "lab-good"]);
    showAnswer(line, false, "D");
    expect(line.textContent).toBe("Not quite. It's D.");
    expect([...classes].sort()).toEqual(["lab-bad", "lab-feedback"]);
    expect(announce).toHaveBeenLastCalledWith("Not quite. It's D.");
    expect(showAnswer(null, false)).toBe("Not quite.");
  });

  it("is one frozen object on lab", () => {
    const answer = createAnswer();
    expect(Object.isFrozen(answer)).toBe(true);
    expect(Object.keys(answer).sort()).toEqual([
      "result",
      "show",
      "text",
      "words",
    ]);
    expect(answer.text(false, "E")).toBe("Not quite. It's E.");
  });
});

describe("progress count (<lab-progress-row>)", () => {
  it("counts score, streak and best streak", () => {
    const count = createProgressCount();
    expect(count.answer(true)).toBe(true);
    expect(count.answer(true)).toBe(true);
    expect(count.answer(false)).toBe(false);
    expect(count.answer(true)).toBe(false);
    expect(count.values).toEqual({ right: 3, total: 4, streak: 1, best: 2 });
  });

  it("keeps the best across a reset, and takes a saved one", () => {
    const count = createProgressCount(5);
    count.answer(true);
    count.reset();
    expect(count.values).toEqual({ right: 0, total: 0, streak: 0, best: 5 });
    count.setBest(-3);
    expect(count.values.best).toBe(0);
    count.setBest(2.7);
    expect(count.values.best).toBe(2);
    expect(createProgressCount(Number.NaN).values.best).toBe(0);
  });

  it("hands out copies of its values", () => {
    const count = createProgressCount();
    const values = count.values;
    values.right = 99;
    expect(count.values.right).toBe(0);
  });

  it("reads the stats attribute", () => {
    expect(parseStats(null)).toEqual([
      ["score", "Score"],
      ["streak", "Streak"],
      ["best", "Best"],
    ]);
    expect(parseStats("score, best time")).toEqual([
      ["score", "Score"],
      ["best", "Best"],
      ["time", "time"],
    ]);
    expect(parseStats("Score Longest_run")).toEqual([
      ["score", "Score"],
      ["longest_run", "Longest run"],
    ]);
    expect(parseStats("  ")).toHaveLength(3);
  });
});

describe("mode switch (<lab-mode-switch>)", () => {
  it("reads modes with and without values", () => {
    expect(parseModes("Intervals, Chords")).toEqual([
      { value: "intervals", label: "Intervals" },
      { value: "chords", label: "Chords" },
    ]);
    expect(parseModes("int:Intervals, prog: Progressions ,, ")).toEqual([
      { value: "int", label: "Intervals" },
      { value: "prog", label: "Progressions" },
    ]);
    expect(parseModes("A, a")).toEqual([{ value: "a", label: "A" }]);
    expect(parseModes(null)).toEqual([]);
    expect(modeValue("Call and response!")).toBe("call-and-response");
    expect(modeValue("??")).toBe("mode");
  });
});

describe("Start button words (<lab-play-button kind>)", () => {
  it("names each kind the standard's way", () => {
    expect(playWords("play")).toEqual({ play: "Play", stop: "Stop" });
    expect(playWords("Start")).toEqual({ play: "Start", stop: "Stop" });
    expect(playWords(" record ")).toEqual({ play: "Record", stop: "Stop" });
    expect(playWords(null)).toBeNull();
    expect(playWords("next")).toBeNull();
  });
});
