import { describe, expect, it, vi } from "vitest";
import { createRandom, mulberry32 } from "../packages/sdk/src/theory/random";
import { fullTheory } from "../packages/sdk/src/theory/theory-full";
import { cutScript, runScript, standIn } from "./cut-script";

const FILE = "note-reader.html";
const theory = fullTheory();

describe("Staff Reader, Notes", () => {
  it("reports the notes read right first time, so routines stop bringing them back", () => {
    const result = vi.fn();
    const scope: Record<string, any> = {
      lab: { result, theory },
      missed: new Map(),
      rightItems: new Set(),
      select: { clef: { value: "treble" }, octave: { value: "any" } },
      attempts: 0,
      firstTry: 0,
      sessionBest: 0,
      streak: 0,
      best: 9,
      times: [],
      races: [],
      racing: false,
      running: false,
      sameNote: (midi: number) => midi === 1,
      setTimeout: () => 0,
    };
    const answer = runScript(
      `${["const label =", "function report(", "function answer("]
        .map((head) => cutScript(FILE, head, "function notesMode("))
        .join("\n")} return answer;`,
      scope,
    );
    const ask = (target: string) =>
      Object.assign(scope, { target, waiting: false, missedThis: false });
    ask("F5");
    answer(1);
    ask("C4");
    answer(0);
    answer(1);
    expect(result.mock.lastCall![0]).toMatchObject({
      missed: ["C4 treble clef"],
      correctItems: ["F5 treble clef"],
    });
  });

  it("brings back only missed notes the range on screen has", () => {
    const due = (pool: string[]) =>
      runScript(
        `${cutScript(FILE, "const reviewFor =")} return reviewFor("treble");`,
        {
          lab: {
            review: ["C6 treble clef", "G4 treble clef", "G2 bass clef"],
            theory,
          },
          $: () => ({ checked: false }),
          pool,
        },
      );
    expect(due(["E4", "F4", "G4"])).toEqual(["G4"]);
    expect(due(["G4", "C6"])).toEqual(["C6", "G4"]);
  });

  it("asks for the note to be played when the microphone is listening", () => {
    const feedback = { textContent: "\n  Find this note on the keyboard.\n" };
    const options = (mic: boolean) => {
      runScript(
        `${cutScript(FILE, "function applyOptions(", "function notesMode(")} applyOptions();`,
        {
          $: (id: string) => (id === "feedback" ? feedback : standIn()),
          usesMic: () => mic,
          racing: true,
        },
      );
      return feedback.textContent;
    };
    expect(options(true)).toBe("Play this note.");
    expect(options(false)).toBe("Find this note on the keyboard.");
    feedback.textContent = "Race stopped. Back to practice.";
    expect(options(true)).toBe("Race stopped. Back to practice.");
  });
});

describe("Staff Reader: due reviews", () => {
  it.each([
    ["intervalsMode", "interval"],
    ["chordsMode", "type"],
  ])("%s: doesn't ask one the set hasn't got", (mode, kind) => {
    const code = cutScript(FILE, "function next() {", `function ${mode}(`);
    const [off, on, due] = ["off", "on", "due"].map((name) => ({ name }));
    const asked = (REVIEW: unknown[]) => {
      const scope: Record<string, any> = {
        REVIEW,
        current: null,
        pool: () => [on, due],
        makeQuestion: (item: unknown) => ({ [kind]: item }),
        tally: { pick: (pool: unknown[]) => pool[0] },
        lab: standIn({
          random: {
            chance: () => true,
            pickOther: (list: unknown[]) => list[0],
          },
        }),
      };
      runScript(`${code} next();`, scope);
      return scope.current[kind];
    };
    expect(asked([off])).toBe(on);
    expect(asked([off, due])).toBe(due);
  });
});

it("Staff Reader, Scales going down: going up and back isn't only melodic minor's", () => {
  const type = (scale: string) => ({ scale });
  const ways = (set: { scale: string }[], asked: { scale: string }) => {
    const make = runScript(
      `${cutScript(FILE, "function makeQuestion(", "function scalesMode(")} return makeQuestion;`,
      {
        $: () => ({ value: "down", checked: false }),
        lab: { random: createRandom(mulberry32(2)) },
        tonicsFor: () => ["C"],
        pool: () => set,
        placeUp: (pcs: string[]) => pcs.map((pc) => `${pc}4`),
        Scale: theory.Scale,
        Note: theory.Note,
      },
    );
    return new Set(Array.from({ length: 60 }, () => make(asked).way as string));
  };
  const major = type("major");
  const melodic = type("melodic minor");
  expect(ways([major, melodic], melodic)).toEqual(new Set(["updown"]));
  expect(ways([major, melodic], major)).toEqual(new Set(["down", "updown"]));
  expect(ways([major], major)).toEqual(new Set(["down"]));
});

it("Staff Reader, Intervals: one half step, two half steps", () => {
  const source = cutScript(
    FILE,
    "how.textContent = ` (${",
    "function intervalsMode(",
  );
  const said = (halfSteps: number) =>
    runScript(`${source} return how.textContent;`, {
      how: {},
      want: { n: 2 },
      halfSteps,
    });
  expect(said(1)).toBe(" (2 letter names, 1 half step)");
  expect(said(2)).toBe(" (2 letter names, 2 half steps)");
});

/** In a Challenge the next question, which stops all sound, comes 0.5 s after a right answer, 2.2 s after a wrong one. */
describe("Staff Reader: played after each answer", () => {
  const played = (after: string, call: string, scope: Record<string, any>) => {
    const sequence = vi.fn();
    runScript(`${cutScript(FILE, "function play(", after)} ${call}`, {
      sounding: (note: string) => note,
      ...scope,
      lab: { sound: { sequence, cancelScheduled: () => {} } },
    });
    const [notes, { gap, duration }] = sequence.mock.lastCall!;
    return { gap, seconds: (notes.length - 1) * gap + duration };
  };
  it("both notes of an interval sound before the next question of a Challenge", () => {
    const current = { lower: "C4", upper: "E4", way: "up" };
    const run = (challenge: object | null) =>
      played("function intervalsMode(", "play();", { current, challenge });
    expect(run({}).seconds).toBeLessThanOrEqual(0.5);
    expect(run(null).gap).toBe(0.7);
  });
  it("a scale fits the time after a wrong answer, up and back down too", () => {
    const run = (count: number, call: string) =>
      played("function scalesMode(", call, {
        current: { notes: Array(count).fill("C4") },
      });
    expect(run(8, "play(2);").seconds).toBeLessThan(2.2);
    expect(run(15, "play(2);").seconds).toBeLessThan(2.2);
    expect(run(8, "play();").gap).toBe(0.32);
  });
});

describe("Staff Reader, Chords: inversions as figured bass", () => {
  const after = "function chordsMode(";
  const part = (head: string) => cutScript(FILE, head, after);
  const setup = [
    "const TYPES =",
    "const INVERSION_NAMES =",
    "const FIGURES =",
    "const figuresOf =",
    "const kindOf =",
    "const inversionText =",
    "function buildAnswers(",
  ]
    .map(part)
    .join("\n");
  /** The figure buttons offered for a set of chords, and each chord's own figure in root position. */
  function figures(symbols: string[]) {
    const shown: Record<string, { value: string; words: string }[]> = {};
    const own = runScript(
      `${setup}
       types = TYPES.filter((t) => symbols.includes(t.symbol));
       buildAnswers();
       return Object.fromEntries(types.map((type) => [type.symbol, inversionText({ type, inversion: 0 })]));`,
      {
        symbols,
        types: [],
        pool() {
          return this.types;
        },
        current: null,
        figured: () => true,
        button: (row: string, value: string, _: string, words: string) => ({
          row,
          value,
          words,
        }),
        choiceList: (row: string) => ({
          replaceChildren: (...buttons: { value: string; words: string }[]) =>
            (shown[row] = buttons),
        }),
      },
    ) as Record<string, string>;
    return { own, offered: shown.inversion!.map((b) => b.value) };
  }

  it("gives sus chords their own figures, never a triad's or a seventh's", () => {
    const { own, offered } = figures(["M", "m", "sus2", "sus4", "7sus4"]);
    expect(own).toEqual({
      M: "5/3",
      m: "5/3",
      sus2: "5/2",
      sus4: "5/4",
      "7sus4": "7/4",
    });
    expect(offered).toEqual(["5/3", "6", "6/4", "5/2", "5/4", "7/4"]);
  });

  it("reads a figure pressed as its inversion, another kind of chord's too", () => {
    const inversionOf = runScript(
      `${part("const FIGURES =")} ${part("const inversionOf =")} return inversionOf;`,
      {},
    ) as (figure: string) => number;
    const all = ["5/3 7 5/2 5/4 7/4", "6 6/5", "6/4 4/3", "4/2"];
    all.forEach((figures, inversion) => {
      for (const figure of figures.split(" "))
        expect(inversionOf(figure), figure).toBe(inversion);
    });
  });

  it("offers only the figures of the chords asked", () => {
    expect(figures(["M", "dim"]).offered).toEqual(["5/3", "6", "6/4"]);
    expect(figures(["7", "m7b5"]).offered).toEqual(["7", "6/5", "4/3", "4/2"]);
    const { own, offered } = figures(["M", "7", "sus4"]);
    expect(offered).toEqual([
      "5/3",
      "6",
      "6/4",
      "7",
      "6/5",
      "4/3",
      "4/2",
      "5/4",
    ]);
    expect(own).toEqual({ M: "5/3", "7": "7", sus4: "5/4" });
  });
});

describe("Staff Reader: a challenge's best", () => {
  it.each(["intervalsMode", "chordsMode", "scalesMode"])(
    "%s: nothing right is no best",
    (mode) => {
      const ended = (right: number, asked = 20, finished = true) => {
        const feedback = { textContent: "" };
        const scope: Record<string, any> = {
          $: (id: string) => (id === "feedback" ? feedback : standIn()),
          document: { querySelectorAll: () => [] },
          bests: {},
          challenge: { key: "k", right, asked, startedAt: 0 },
          next: () => {},
        };
        runScript(
          `${cutScript(FILE, "function endChallenge(", `function ${mode}(`)} endChallenge(${finished});`,
          scope,
        );
        return [feedback.textContent.includes("new best"), scope.bests.k];
      };
      expect(ended(0)).toEqual([false, undefined]);
      const kept = [true, expect.objectContaining({ right: 1 })];
      expect(ended(1)).toEqual(kept);
      // "Stop challenge" in the moment after the last answer: it was finished.
      expect(ended(1, 20, false)).toEqual(kept);
      expect(ended(1, 19, false)).toEqual([false, undefined]);
    },
  );
});

it("Staff Reader, Notes: the microphone is heard at the pitch the instrument reads", () => {
  /** What is marked when `sounding` is held on an instrument that reads in `reads`. */
  const heard = (reads: string, sounding: string) => {
    let onPitch = (_: object) => {};
    const answer = vi.fn();
    runScript(
      `${cutScript(FILE, "const READS_UP =")} ${cutScript(FILE, "lab.mic.onPitch(")}`,
      {
        lab: { mic: { onPitch: (hear: typeof onPitch) => (onPitch = hear) } },
        usesMic: () => true,
        select: { reads: { value: reads } },
        lastReading: 0,
        steady: 0,
        heard: null,
        held: null,
        acceptAfter: 0,
        answer,
      },
    );
    for (let i = 0; i < 6; i++) onPitch({ midi: theory.Note.midi(sounding) });
    expect(answer).toHaveBeenCalledTimes(1);
    return theory.Note.fromMidi(answer.mock.lastCall![0]);
  };
  // Each player fingers the C5 on the staff.
  expect(heard("C", "C5")).toBe("C5");
  expect(heard("Bb", "Bb4")).toBe("C5");
  expect(heard("Bb-tenor", "Bb3")).toBe("C5");
  expect(heard("Eb", "Eb4")).toBe("C5");
  expect(heard("Eb-baritone", "Eb3")).toBe("C5");
  expect(heard("F", "F4")).toBe("C5");
});
