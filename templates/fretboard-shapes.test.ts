import { Note } from "tonal";
import { describe, expect, it, vi } from "vitest";
import { noteLabel } from "../packages/sdk/src/theory/note-names";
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

  it("names the instrument only when the answers were all on one", () => {
    const summary = (...playedOn: string[]) => {
      let said = "";
      runScript(`${cutScript(FILE, "function report(")} report();`, {
        ...{ correct: 5, attempts: 6, sessionBest: 3, topChallenge: 0 },
        instrumentId: "bass",
        playedOn: new Set(playedOn),
        missed: new Map(),
        rightItems: new Set(),
        lab: { result: (r: { summary: string }) => (said = r.summary) },
      });
      return said;
    };
    expect(summary("bass")).toContain("5 of 6 on the bass right");
    expect(summary("guitar", "bass")).toContain("5 of 6 on 2 instruments");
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

  it("spells a tritone as its pair is usually named", () => {
    const spell = runScript(
      `${["const SPELLINGS =", "const weight =", "function spellRoot(", "const TRITONES =", "const spellInterval ="].map((head) => cutScript(FILE, head)).join("\n")} return spellInterval;`,
      { Note },
    ) as (pc: number, item: { id: string; semis: number }) => string[];
    const tritone = { id: "4A", semis: 6 };
    expect(spell(11, tritone)).toEqual(["B", "F"]);
    expect(spell(4, tritone)).toEqual(["E", "Bb"]);
    expect(spell(0, tritone)).toEqual(["C", "F#"]);
    for (let pc = 0; pc < 12; pc++) {
      const [low, high] = spell(pc, tritone).map((n) => Note.chroma(n)!);
      expect([low, (high! - low! + 12) % 12]).toEqual([pc, 6]);
    }
    expect(spell(3, { id: "6m", semis: 8 })).toEqual(["D#", "B"]);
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

it("plays a tapped fret, and a root after the answer, at the press", () => {
  const times: number[] = [];
  const lab = {
    sound: {
      pressTime: () => 7,
      note: (_: number, __: string, time: number) => times.push(time),
    },
  };
  runScript(
    `${cutScript(FILE, "function onFret(")} onFret({ detail: { string: 2, fret: 1, midi: 60 } });`,
    {
      mode: "find",
      answered: false,
      NAMES: [],
      nameOf: String,
      stringName: String,
      current: { string: 1, fret: 5, midi: 64 },
      $: () => ({ checked: true }),
      lab,
    },
  );
  runScript(`${cutScript(FILE, "function chooseRoot(")} chooseRoot(0);`, {
    answered: true,
    lab,
  });
  expect(times).toEqual([7, 7]);
});

describe("Find it, by ear", () => {
  /** The finder's listener, for a note asked, with the answers it settled. */
  function listener(asked: number) {
    let hear = (_: object) => {};
    let now = 1000;
    const settled: boolean[] = [];
    const scope: Record<string, any> = {
      mode: "find",
      answered: false,
      performance: { now: () => now },
      current: { string: 1, fret: 5, midi: asked },
      settle: (right: boolean) => {
        settled.push(right);
        scope.answered = true;
      },
      lab: standIn({ mic: { onPitch: (then: typeof hear) => (hear = then) } }),
    };
    runScript(
      ["let own = {", "let heard = null,", "lab.mic.onPitch((reading) =>"]
        .map((head) => cutScript(FILE, head, "// Find it by playing:"))
        .join("\n"),
      scope,
    );
    return {
      scope,
      settled,
      ring: (midi: number, readings = 4) => {
        for (let i = 0; i < readings; i++) hear({ midi, at: (now += 25) });
      },
      silence: () => (now += 400),
    };
  }

  it("doesn't take a note still ringing from the last answer for the next one", () => {
    const { scope, settled, ring, silence } = listener(55);
    ring(55, 12);
    expect(settled).toEqual([true]);
    // Next: the same note on another string, while the old one still rings.
    scope.current = { string: 2, fret: 0, midi: 55 };
    scope.answered = false;
    ring(55, 12);
    expect(settled).toEqual([true]);
    silence();
    ring(55);
    expect(settled).toEqual([true, true]);
  });
});

describe("Find notes: the names chosen", () => {
  const part = (head: string) => cutScript(FILE, head, "function finderMode(");
  const nameOf = (names: string) =>
    runScript(
      `${part("const NAMES =")} ${part("const system =")} ${part("const nameOf =")} return nameOf;`,
      { lab: { settings: { values: { names } }, theory: { noteLabel } } },
    ) as (pc: number) => string;

  it("says notes in the chosen system", () => {
    expect([10, 11].map(nameOf("letter"))).toEqual(["A#", "B"]);
    expect([10, 11].map(nameOf("german"))).toEqual(["Ais", "H"]);
    expect([0, 11].map(nameOf("solfege"))).toEqual(["Do", "Si"]);
  });

  it("takes the names asked for, else the ones picked in Shapes, and neither makes the tool preset", () => {
    const settings = (names: string, picked?: string) =>
      runScript(
        `${cutScript(FILE, "const SETTING_DEFAULTS =")} ${cutScript(FILE, "function settingsFor(")} return settingsFor("finder");`,
        {
          store: { slots: { shapes: picked && { names: picked } } },
          realLab: {
            settings: {
              preset: true,
              values: {
                tool: "finder",
                instrument: "guitar",
                finderMode: "name",
                finderFrets: 5,
                finderPlay: true,
                names,
              },
            },
          },
        },
      );
    expect(settings("german", "ut").values.names).toBe("german");
    expect(settings("letter", "ut").values.names).toBe("ut");
    expect(settings("letter").values.names).toBe("letter");
    expect(settings("german").preset).toBe(false);
  });

  it("marks the right button after a wrong name, whatever it is called", () => {
    const buttons = Array.from({ length: 12 }, () => {
      const classes: string[] = [];
      return {
        classList: { add: (name: string) => classes.push(name) },
        classes,
      };
    });
    let said = "";
    runScript(
      `${part("const NAMES =")} ${part("function nameAnswer(")} nameAnswer("C", names[0]);`,
      {
        answered: false,
        mode: "name",
        system: "german",
        nameOf: (pc: number) =>
          noteLabel(pc, { names: "german", octave: "none" }),
        names: buttons,
        current: { midi: 59 },
        $: () => ({ children: buttons }),
        settle: (_: boolean, message: string) => (said = message),
        lab: {
          answer: { text: (_: boolean, right: string) => `It's ${right}.` },
        },
      },
    );
    expect(said).toBe("It's H.");
    expect(buttons[0]!.classes).toEqual(["lab-wrong"]);
    expect(buttons[11]!.classes).toEqual(["lab-correct"]);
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

it("Find a note: ticking a string keeps the row, so the keyboard keeps its place", () => {
  const made: any[] = [];
  const replaceChildren = vi.fn();
  const chosen: Record<string, number[]> = { bass: [0, 1] };
  runScript(`${cutScript(FILE, "function buildStrings(")} buildStrings();`, {
    chosen,
    instrumentId: "bass",
    instrument: { strings: ["E", "A", "D", "G"] },
    $: () => ({ replaceChildren }),
    document: {
      createElement: (tag: string) => {
        const element: any = {
          append: () => {},
          addEventListener: (_: string, run: () => void) =>
            (element.change = run),
        };
        if (tag === "input") made.push(element);
        return element;
      },
    },
  });
  const tick = (string: number, on: boolean) => {
    made[string].checked = on;
    made[string].change();
  };
  tick(2, true);
  tick(3, true);
  tick(0, false);
  expect(chosen.bass).toEqual([1, 2, 3]);
  expect(replaceChildren).toHaveBeenCalledTimes(1);
  // One always stays on.
  for (const string of [1, 2, 3]) tick(string, false);
  expect(chosen.bass).toEqual([3]);
  expect(made[3].checked).toBe(true);
});

it.each([
  ["fretboard-shapes.html", "tool", "notes"],
  ["interval-ear.html", "hear", "chords"],
  ["key-signature-reader.html", "task", "write"],
  ["note-reader.html", "read", "chords"],
])(
  "%s: a mode picked before the saved data came doesn't replace it",
  async (file, key, name) => {
    const realLab = { settings: { preset: false } };
    let arrive = () => {};
    const scope: Record<string, any> = {
      loaded: new Promise<void>((done) => (arrive = done)),
      store: {},
      stage: { dataset: {} },
      MODES: { [name]: true },
      writeStore: vi.fn(),
      start: vi.fn(),
      realLab,
    };
    const pressed = runScript(
      `${cutScript(file, "const choose = (")} return choose(name);`,
      { ...scope, name },
    );
    expect(scope.writeStore).not.toHaveBeenCalled();
    scope.store.mine = 1;
    arrive();
    await pressed;
    expect(scope.start).toHaveBeenCalledWith(name);
    expect(scope.store).toEqual({ mine: 1, [key]: name });

    // In a routine the mode changes, and the musician's own opening mode stays.
    realLab.settings.preset = true;
    const routine = { ...scope, store: {}, start: vi.fn(), name };
    await runScript(
      `${cutScript(file, "const choose = (")} return choose(name);`,
      routine,
    );
    expect(routine.start).toHaveBeenCalledWith(name);
    expect(routine.store).toEqual({});
  },
);
