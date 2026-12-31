import { describe, expect, it, vi } from "vitest";
import { cutScript, runScript, standIn } from "./cut-script";

/** Fretboard Shapes: pieces of its script, run with stand-ins for the page. */
const FILE = "fretboard-shapes.html";

describe("Shapes", () => {
  it("says two octaves, a minor 10th and an octave", () => {
    const an = runScript(`${cutScript(FILE, "const an =")} return an;`, {});
    expect(["two octaves", "minor 10th", "octave"].map(an)).toEqual([
      "two octaves",
      "a minor 10th",
      "an octave",
    ]);
  });

  it("names a best of 0 after a challenge with nothing right", () => {
    const feedback = standIn();
    runScript(`${cutScript(FILE, "function endChallenge(")} endChallenge();`, {
      challenge: { score: 0 },
      bests: {},
      bestKey: () => "chords-guitar",
      topChallenge: 0,
      $: (id: string) => (id === "feedback" ? feedback : standIn()),
    });
    expect(feedback.textContent).toBe("0 in 60 seconds. Best: 0.");
  });

  it("silences the last shape before a new one plays", () => {
    const heard: string[] = [];
    runScript(
      `${cutScript(FILE, "function play(")} play({ item: { kind: "chords" }, marks: [{ midi: 48 }, { midi: 52 }] });`,
      {
        current: null,
        lab: {
          sound: {
            cancelScheduled: () => heard.push("quiet"),
            sequence: () => heard.push("notes"),
          },
        },
      },
    );
    expect(heard).toEqual(["quiet", "notes", "notes"]);
  });
});

describe("Find notes", () => {
  it("reports the notes found, so a missed one can clear, but not one also missed", () => {
    let result: { missed: string[]; correctItems: string[] } | undefined;
    const part = (head: string) =>
      cutScript(FILE, head, "function finderMode(");
    runScript(
      `${part("function report()")} ${part("function settle(")}
       for (const [note, right] of answers) { current = { note, string: 0, midi: 60 }; settle(right, ""); }`,
      {
        answers: [
          ["G on the D string", true],
          ["C on the A string", false],
          ["C on the A string", true],
        ],
        label: ({ note }: { note: string }) => note,
        missed: new Map(),
        rightItems: new Set(),
        ...{
          attempts: 0,
          correct: 0,
          streak: 0,
          best: 0,
          sessionBest: 0,
          current: null,
          answered: false,
        },
        lab: { result: (value: typeof result) => (result = value) },
      },
    );
    expect(result).toMatchObject({
      attempts: 3,
      correct: 2,
      missed: ["C on the A string"],
      correctItems: ["G on the D string"],
    });
  });
});

describe("Find it, listening and playing", () => {
  it("doesn't take the note a tap on the wrong string played for the musician's", () => {
    let hear = (_: object) => {};
    let now = 1000;
    const settle = vi.fn();
    const scope: Record<string, any> = {
      ...{ mode: "find", answered: false, settle },
      performance: { now: () => now },
      NAMES: "C C# D D# E F F# G G# A A# B".split(" "),
      current: { string: 1, fret: 5, midi: 64 },
      instrument: { sound: "guitar" },
      stringName: String,
      $: () => ({ checked: true, textContent: "" }),
      lab: standIn({
        mic: { onPitch: (then: typeof hear) => (hear = then) },
        answer: { text: () => "Right" },
      }),
    };
    const file = "fretboard-shapes.html";
    const onFret = runScript(
      `${[
        "let own = {",
        "const OWN_NOTE_MS",
        "let heard = null,",
        "function onFret(",
        "lab.mic.onPitch((reading) =>",
      ]
        .map((head) =>
          cutScript(file, head, "/** Find it: a tap on the asked string"),
        )
        .join("\n")} return onFret;`,
      scope,
    ) as (event: object) => void;
    const sound = (midi: number) => {
      for (let i = 0; i < 4; i++) hear({ midi, at: (now += 25) });
    };
    onFret({ detail: { string: 2, fret: 9, midi: 64 } });
    sound(64);
    expect(settle).not.toHaveBeenCalled();
    now += 2000;
    sound(64);
    expect(settle).toHaveBeenCalledWith(true, expect.any(String));
  });
});

describe("Find notes: what lights after an answer", () => {
  const part = (head: string) => cutScript(FILE, head, "function finderMode(");
  /** Asked for C on the A string (fret 3): the marks left on the neck. */
  function marksAfter(mode: string, code: string) {
    let marks: [string, string][] = [];
    runScript(
      `${part("function settle(")} ${part("function onFret(")} ${part("const NAMES =")} ${code}`,
      {
        mode,
        current: { string: 5, fret: 3, midi: 48 },
        answered: false,
        streak: 0,
        attempts: 0,
        correct: 0,
        sessionBest: 0,
        best: 0,
        missed: new Map(),
        rightItems: new Set(),
        neck: {
          clear: () => (marks = []),
          mark: (at: string | { string: number; fret: number }, mark: string) =>
            marks.push([
              typeof at === "string" ? at : `${at.string}:${at.fret}`,
              mark,
            ]),
        },
      },
    );
    return marks;
  }
  const press = (fret: number) =>
    `onFret({ detail: { string: 5, fret: ${fret}, midi: ${45 + fret} } });`;

  it("marks a wrong fret pressed red and the right one green", () => {
    expect(marksAfter("find", press(2))).toEqual([
      ["C", "hint"],
      ["5:3", "good"],
      ["5:2", "bad"],
    ]);
  });
  it("marks a right one green, an octave up too", () => {
    expect(marksAfter("find", press(3)).slice(1)).toEqual([
      ["5:3", "good"],
      ["5:3", "good"],
    ]);
    expect(marksAfter("find", press(15)).slice(1)).toEqual([
      ["5:3", "good"],
      ["5:15", "good"],
    ]);
  });
  it("keeps the place asked about red when it is named wrong", () => {
    expect(marksAfter("name", `settle(false, "");`)).toEqual([
      ["C", "hint"],
      ["5:3", "bad"],
    ]);
    expect(marksAfter("name", `settle(true, "");`)[1]).toEqual(["5:3", "good"]);
  });
});
