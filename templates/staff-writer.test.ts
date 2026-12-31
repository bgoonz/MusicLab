import { describe, expect, it, vi } from "vitest";
import { fullTheory } from "../packages/sdk/src/theory/theory-full";
import { cutScript, runScript, standIn } from "./cut-script";

const FILE = "staff-writer.html";
const theory = fullTheory();
const { Note } = theory;

function writer(question: object, pitches: string[], over: object = {}) {
  const feedback = { textContent: "" };
  const finish = vi.fn();
  const scope: Record<string, any> = {
    lab: { theory },
    Note,
    current: question,
    answered: false,
    entry: {
      notes: pitches.map((p) =>
        p === "rest" ? { rest: true, pitches: [] } : { pitches: [p] },
      ),
      querySelector: () => null,
    },
    $: (id: string) =>
      id === "feedback" ? feedback : { value: "given", checked: false },
    say: (note: string) => note,
    finish,
    ...over,
  };
  runScript(
    `${[
      "const INTERVALS =",
      "const LETTERS =",
      "const stepOf =",
      "const same =",
      "const an =",
      "const written =",
      "const spelledAs =",
      "function intervalName(",
      "function judge(",
      "function check(",
    ]
      .map((head) => cutScript(FILE, head))
      .join("\n")} check();`,
    scope,
  );
  return { said: feedback.textContent, judged: finish.mock.calls };
}

describe("Staff Writer: what isn't an answer yet doesn't count", () => {
  const note = { mode: "note", pc: "C", answer: ["C4"] };
  const interval = {
    mode: "interval",
    dir: "up",
    ivl: "3M",
    name: "major 3rd",
    given: ["C4"],
    answer: ["C4", "E4"],
  };
  const scale = {
    mode: "scale",
    tonic: "C",
    scale: { name: "major" },
    up: ["C", "D", "E", "F", "G", "A", "B"],
    given: ["C4"],
    answer: ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"],
  };
  const chord = {
    mode: "chord",
    pcs: ["C", "E", "G"],
    inv: 0,
    answer: ["C4", "E4", "G4"],
  };
  it.each([
    ["two notes for one", note, ["C4", "D4"], "Write just one note."],
    ["a rest", note, ["C4", "rest"], "Leave out rests: write only notes."],
    [
      "two notes for an interval",
      interval,
      ["C4", "E4", "G4"],
      "Add just one note to the one given.",
    ],
    [
      "half a scale",
      scale,
      ["C4", "D4", "E4"],
      "Not finished: it has 8 notes, and you wrote 3.",
    ],
    ["one note of a chord", chord, ["C4"], "Write all the chord's notes."],
  ])("%s", (_, question, pitches, says) => {
    expect(writer(question, pitches)).toEqual({ said: says, judged: [] });
  });
  it("a whole answer, right or wrong, does", () => {
    expect(writer(note, ["C4"]).judged).toEqual([[true, "Right: C4."]]);
    expect(writer(note, ["D4"]).judged[0]![0]).toBe(false);
    expect(writer(scale, ["C4", "D4", "Eb4"]).judged[0]![0]).toBe(false);
  });
  it("names the interval written in words", () => {
    const third = (wrote: string) => writer(interval, ["C4", wrote]).judged[0]!;
    expect(third("C#4")[1]).toContain("(an augmented unison above)");
    expect(third("F4")[1]).toContain("(a perfect 4th above)");
    expect(third("E5")[1]).toContain("(a major 10th above)");
    expect(third("Cb5")[1]).toContain("(a diminished octave above)");
  });
});

describe("Staff Writer on the guitar's clef", () => {
  const heard = (clef: string, press: string) => {
    const cancelScheduled = vi.fn();
    const sequence = vi.fn(() =>
      expect(cancelScheduled).toHaveBeenCalledOnce(),
    );
    const clicks: Record<string, () => void> = {};
    runScript(
      `${[
        "const sounding =",
        "function play(",
        '$("hear-mine").addEventListener(',
        '$("hear-answer").addEventListener(',
      ]
        .map((head) => cutScript(FILE, head))
        .join("\n")}`,
      {
        Note,
        lab: { sound: { sequence, cancelScheduled } },
        current: { mode: "note", answer: ["C4"] },
        entry: { notes: [{ pitches: ["E4"] }, { pitches: ["C4", "G4"] }] },
        $: (id: string) => ({
          value: clef,
          addEventListener: (_: string, run: () => void) => (clicks[id] = run),
        }),
      },
    );
    clicks[press]!();
    return (sequence.mock.lastCall as unknown[])[0];
  };
  it("plays both answers where a guitar sounds", () => {
    expect(heard("treble-8", "hear-mine")).toEqual([52, [48, 55]]);
    expect(heard("treble-8", "hear-answer")).toEqual([48]);
    expect(heard("treble", "hear-mine")).toEqual([64, [60, 67]]);
    expect(heard("treble", "hear-answer")).toEqual([60]);
  });
});

it("Staff Writer: a challenge with nothing right is no best", () => {
  const ended = (right: number, bests: Record<string, object> = {}) => {
    const feedback = { textContent: "" };
    runScript(
      `${[
        "const challengeKey =",
        "const clock =",
        "function bestText(",
        "function endChallenge(",
      ]
        .map((head) => cutScript(FILE, head))
        .join("\n")} endChallenge(true);`,
      {
        $: (id: string) =>
          id === "feedback"
            ? feedback
            : standIn({ value: "180", children: [] }),
        mode: "note",
        bests,
        challenge: { right, done: 10, seconds: 180, startedAt: 0 },
        endedAt: 0,
      },
    );
    return [feedback.textContent, Object.keys(bests).length];
  };
  expect(ended(0)).toEqual(["Time's up: 0 right of 10.", 0]);
  expect(ended(1)).toEqual(["Time's up: 1 right of 10. A new best!", 1]);
  expect(ended(0, { "note-180": { right: 3 } })[0]).toBe(
    "Time's up: 0 right of 10. Your best: 3.",
  );
});

it("Staff Writer: the staff takes letters in the note names chosen", () => {
  const set: string[] = [];
  let names = "letter";
  const scope: Record<string, any> = {
    entry: {
      setAttribute: (name: string, value: string) =>
        set.push(`${name}=${value}`),
    },
    names: () => names,
    id: "names",
    persist: () => {},
    current: null,
    challenge: {},
  };
  let change = () => {};
  scope.$ = () => ({
    addEventListener: (_: string, then: () => void) => (change = then),
  });
  runScript(
    `${cutScript("staff-writer.html", "const nameEntry =")} ${cutScript("staff-writer.html", '$(id).addEventListener("change", () => {', 'for (const id of OPTION_IDS.filter((id) => id !== "clef")) {')}`,
    scope,
  );
  names = "german";
  change();
  expect(set).toEqual(["names=german"]);
});

it("Staff Writer: a scale can start on every letter on every clef", () => {
  for (const clef of ["treble", "bass", "alto", "tenor", "treble-8", "grand"]) {
    const tops: Record<string, string> = {
      bass: "A3",
      alto: "G4",
      tenor: "E4",
    };
    const { placed, stack, stepOf } = runScript(
      `${[
        "const LETTERS =",
        "const stepOf =",
        "function stack(",
        "function range(",
        "const fits =",
        "function placed(",
      ]
        .map((head) => cutScript(FILE, head))
        .join("\n")} return { placed, stack, stepOf };`,
      {
        Note,
        $: () => ({ value: clef }),
        lab: {
          notation: { clefTopLine: () => tops[clef] ?? "F5" },
          random: { pick: (list: unknown[]) => list[0] },
        },
      },
    );
    for (const tonic of ["C", "D", "E", "F", "G", "A", "B", "Bb"]) {
      const { notes } = theory.Scale.get(`${tonic} major`);
      const scale = placed((oct: number) => [
        ...stack(notes, oct),
        tonic + (oct + 1),
      ]);
      expect(scale, `${tonic} on ${clef}`).not.toBeNull();
      // A second ledger line only when one isn't enough.
      if (clef === "treble")
        expect(
          stepOf(scale[0]) < stepOf("C4") ||
            stepOf(scale.at(-1)) > stepOf("A5"),
          tonic,
        ).toBe(tonic[0] === "B");
    }
  }
});
