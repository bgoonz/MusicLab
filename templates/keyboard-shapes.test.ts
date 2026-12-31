import { Interval, Note } from "tonal";
import { describe, expect, it, vi } from "vitest";
import { cutScript, runScript, standIn } from "./cut-script";

/** Keyboard Shapes: pieces of its script, run with stand-ins for the page. */
const FILE = "keyboard-shapes.html";

describe("Build it: the right one shown after a mistake", () => {
  /** The keys lit as a hint after pressing `pressed` for `chord`, asked with its root at `root`. */
  const hint = (
    chord: string[],
    root: string,
    asked: string[],
    pressed: string[],
    low = "C4",
  ) => {
    const intervals = chord;
    const lit: string[] = [];
    runScript(`${cutScript(FILE, "function checkChord(")} checkChord();`, {
      Note,
      answered: false,
      selected: new Set(pressed.map((n) => Note.midi(n))),
      current: {
        item: { intervals, semis: intervals.map((i) => Interval.semitones(i)) },
        root,
        rootPc: Note.chroma(root),
        midis: asked.map((n) => Note.midi(n)),
      },
      low: Note.midi(low),
      high: Note.midi("B5"),
      $: () => ({ checked: true }),
      keys: {
        clear: () => {},
        highlight: (midis: number[], mark: string) => {
          if (mark === "hint") lit.push(...midis.map((m) => Note.fromMidi(m)));
        },
      },
    });
    return lit;
  };
  const MAJOR = ["1P", "3M", "5P"];

  it("is the chord asked, when its root isn't on the keyboard under the lowest key pressed", () => {
    // G major in 1st inversion, B D G; C E G pressed. It used to light B D♯ F♯.
    expect(hint(MAJOR, "G", ["B4", "D5", "G5"], ["C4", "E4", "G4"])).toEqual([
      "B4",
      "D5",
      "G5",
    ]);
  });
  it("is in root position near the keys pressed, when that fits", () => {
    expect(hint(MAJOR, "G", ["B4", "D5", "G5"], ["A4", "C5", "E5"])).toEqual([
      "G4",
      "B4",
      "D5",
    ]);
  });
  it("always has the chord's own notes", () => {
    for (const root of [
      "C",
      "Db",
      "D",
      "Eb",
      "E",
      "F",
      "F#",
      "G",
      "Ab",
      "A",
      "Bb",
      "B",
    ]) {
      const notes = MAJOR.map((i) => Note.transpose(root, i));
      const third = Note.midi(`${notes[1]}4`)!;
      const above = (pc: string, from: number) =>
        from + ((Note.chroma(pc)! - from + 1200) % 12);
      const fifth = above(notes[2]!, third);
      const asked = [third, fifth, above(root, fifth)].map((m) =>
        Note.fromMidi(m),
      );
      for (const pressed of [
        ["C4", "C#4"],
        ["F4", "F#4"],
        ["A5", "B5"],
      ])
        expect(
          new Set(hint(MAJOR, root, asked, pressed).map((n) => Note.chroma(n))),
          root,
        ).toEqual(new Set(notes.map((n) => Note.chroma(n))));
    }
  });
});

it("plays a root after the answer at the press", () => {
  let at = 0;
  runScript(`${cutScript(FILE, "const playRootAnswer =")} playRootAnswer(0);`, {
    lab: {
      sound: {
        pressTime: () => 7,
        note: (_: number, __: string, time: number) => (at = time),
      },
    },
  });
  expect(at).toBe(7);
});

describe("What the answer says", () => {
  const spelling = [
    "const SPELLINGS =",
    "const weight =",
    "function spellRoot(",
    "const TRITONES =",
    "const spellInterval =",
  ]
    .map((head) => cutScript(FILE, head))
    .join("\n");

  it("spells a tritone as its pair is usually named", () => {
    const spell = runScript(`${spelling} return spellInterval;`, { Note }) as (
      pc: number,
      item: { id: string; semis: number },
    ) => string[];
    const tritone = { id: "4A", semis: 6 };
    expect(spell(11, tritone)).toEqual(["B", "F"]);
    expect(spell(4, tritone)).toEqual(["E", "Bb"]);
    expect(spell(0, tritone)).toEqual(["C", "F#"]);
    for (let pc = 0; pc < 12; pc++) {
      const [low, high] = spell(pc, tritone).map((n) => Note.chroma(n)!);
      expect([low, (high! - low! + 12) % 12]).toEqual([pc, 6]);
    }
  });

  it("counts the wrong notes, not their keys: an extra C in two octaves is one", () => {
    const said = (pressed: string[]) => {
      let message = "";
      runScript(`${cutScript(FILE, "function checkChord(")} checkChord();`, {
        Note,
        answered: false,
        selected: new Set(pressed.map((n) => Note.midi(n))),
        current: {
          item: { intervals: ["1P", "3M", "5P"], semis: [0, 4, 7] },
          root: "D",
          rootPc: 2,
          midis: [62, 66, 69],
        },
        low: 60,
        high: 83,
        nameOf: String,
        describe: () => "D major",
        settle: (_: boolean, text: string) => (message = text),
        $: () => ({ checked: true }),
      });
      return message;
    };
    expect(said(["C4", "D4", "F#4", "A4", "C5"])).toContain("C isn't in it");
    expect(said(["C4", "D4", "F4", "F#4", "A4"])).toContain(
      "C, F aren't in it",
    );
  });
});

it("a challenge with nothing right names a best of 0", () => {
  const feedback = standIn();
  runScript(`${cutScript(FILE, "function endChallenge(")} endChallenge();`, {
    challenge: { score: 0 },
    bests: {},
    bestKey: () => "chords-name",
    topChallenge: 0,
    $: (id: string) => (id === "feedback" ? feedback : standIn()),
  });
  expect(feedback.textContent).toBe("0 in 60 seconds. Best: 0.");
});

it("a new shape silences the last one before it plays", () => {
  const heard: string[] = [];
  runScript(
    `${cutScript(FILE, "function play(")} play({ item: { kind: "chords" }, midis: [60, 64, 67] });`,
    {
      current: null,
      lab: {
        sound: {
          cancelScheduled: () => heard.push("quiet"),
          sequence: () => heard.push("one by one"),
          notes: () => heard.push("together"),
        },
      },
    },
  );
  expect(heard).toEqual(["quiet", "one by one", "together"]);
});

it("a missed shape comes back only when the chosen set has it", () => {
  const third = { kind: "intervals", label: "major 3rd" };
  const sixth = { kind: "intervals", label: "minor 6th" };
  const pick = (allowed: object[]) =>
    runScript(`${cutScript(FILE, "function pickItem(")} return pickItem();`, {
      allowed: () => allowed,
      REVIEW: [sixth],
      mode: "intervals",
      challenge: false,
      current: null,
      tally: { pick: (pool: object[]) => pool[0] },
      lab: {
        random: {
          chance: () => true,
          pickOther: (from: object[]) => from[0],
        },
      },
    });
  expect(pick([third, sixth])).toBe(sixth);
  expect(pick([third])).toBe(third); // asked, its extra button would give it away
});

describe("the saved settings come after the page is drawn", () => {
  const VALUES = { mode: "chords", names: "letter", range: "two" };
  const SAVED = {
    mode: "scales",
    names: "german",
    range: "three",
    bests: { "chords-name": 7 },
    tally: { old: 1 },
  };
  /** The page: `during` is what the musician does before the saved settings come. */
  function open(during: (page: Record<string, any>) => void) {
    const added: unknown[] = [];
    let saved: any = null;
    let arrive = (_: unknown) => {};
    const page: Record<string, any> = {
      lab: {
        settings: { values: VALUES, preset: false },
        load: () => ({ then: (run: typeof arrive) => (arrive = run) }),
        save: (data: unknown) => ((saved = data), Promise.resolve()),
        tally: (data: unknown) => ({
          add: (...answer: unknown[]) => added.push(answer),
          toJSON: () => data,
        }),
      },
      window: {
        clearTimeout: () => {},
        setTimeout: (run: () => void) => (run(), 1),
      },
      shown: { ...VALUES },
      options: () => ({ ...page.shown }),
      apply: (settings: Record<string, string>) => {
        for (const key of Object.keys(VALUES)) page.shown[key] = settings[key];
      },
      opened: {},
      unshown: null,
      arrived: false,
      owed: false,
      early: [],
      custom: { chords: ["M", "m"] },
      bests: {},
      tally: { toJSON: () => null },
      kept: null,
      challenge: null,
      attempts: 0,
      listened: false,
      pickedRoot: null,
      selected: new Set(),
      touched: true,
      bestKey: () => "chords-name",
    };
    const { persist } = runScript(
      `${["const changes =", "function preferences(", "const saveNow =", "const persist =", "apply(lab.settings.values);", "opened = options();", "const openedCustom =", "lab.load().then("].map((head) => cutScript(FILE, head)).join("\n")} return { persist };`,
      page,
    );
    page.persist = persist;
    during(page);
    expect(saved).toBeNull(); // it would have replaced everything saved
    arrive(SAVED);
    persist();
    return { page, saved, added };
  }

  it("a tap alone changes nothing: they are shown", () => {
    const { page, saved } = open(() => {});
    expect(page.shown).toMatchObject({ mode: "scales", names: "german" });
    expect(saved).toMatchObject({ mode: "scales", range: "three" });
  });
  it("one changed meanwhile stays, the others are the saved ones", () => {
    const { page, saved } = open((p) => {
      p.shown.range = "low";
      p.persist();
    });
    expect(page.shown).toEqual({
      mode: "scales",
      names: "german",
      range: "low",
    });
    expect(saved).toMatchObject({ mode: "scales", range: "low" });
  });
  it("answering already: the question stays, and nothing saved is lost", () => {
    const { page, saved, added } = open((p) => {
      p.attempts = 1;
      p.early.push(["major triad", true]);
      p.persist();
    });
    expect(page.shown).toEqual(VALUES);
    expect(saved).toMatchObject({
      mode: "scales",
      names: "german",
      range: "three",
      bests: { "chords-name": 7 },
    });
    expect(added).toEqual([["major triad", true]]);
  });
});

it("Build it shows every key the shape needs on a phone, wherever it starts", () => {
  const WIDTH = 33;
  const [low, high] = [60, 83]; // C4 to B5
  const isWhite = (midi: number) => ![1, 3, 6, 8, 10].includes(midi % 12);
  const whites = Array.from({ length: 24 }, (_, i) => low + i).filter(isWhite);
  /** The left edge of the keys after asking for `midis`, on a phone where 300 px of them show. */
  const scrolled = (mode: string, midis: number[]) => {
    const host = {
      clientWidth: 300,
      scrollWidth: whites.length * WIDTH,
      left: 0,
      scrollTo({ left }: { left: number }) {
        host.left = Math.min(left, host.scrollWidth - host.clientWidth);
      },
    };
    runScript(
      `${cutScript(FILE, "function reveal(")} ${cutScript(FILE, "function next(")} next();`,
      {
        mode,
        direction: "build",
        low,
        high,
        matchMedia: () => ({ matches: false }),
        window: standIn(),
        makeQuestion: () => ({ item: {}, midis, start: midis[0], names: [] }),
        $: (id: string) => (id === "keys-host" ? host : standIn()),
      },
    );
    return host;
  };
  for (const [mode, shape] of [
    ["intervals", [0, 8]],
    ["intervals", [0, 12]],
    ["chords", [0, 4, 7, 11]],
  ] as const)
    for (let start = low; start + shape.at(-1)! <= high; start++) {
      const midis = shape.map((step) => start + step);
      const { left, clientWidth } = scrolled(mode, midis);
      for (const midi of midis.filter(isWhite)) {
        const at = whites.indexOf(midi) * WIDTH;
        expect(at, `${mode} ${midis}`).toBeGreaterThanOrEqual(left);
        expect(at + WIDTH).toBeLessThanOrEqual(left + clientWidth);
      }
    }
});

it("an interval answered on a phone leaves the keys where they are, both notes in view", () => {
  const revealed = vi.fn();
  const marks: unknown[][] = [];
  runScript(
    `${cutScript(FILE, "function light(")} ${cutScript(FILE, "function onKey(")}
     try { onKey({ detail: { midi: 77, source: "touch" } }); } catch (done) { if (done !== stop) throw done; }`,
    {
      answered: false,
      direction: "build",
      mode: "intervals",
      current: { start: 65, midis: [65, 77] },
      keys: {
        clear: () => {},
        highlight: (...mark: unknown[]) => marks.push(mark),
      },
      reveal: revealed,
      // Up to the marks: the words come after.
      stop: "marked",
      Note: {
        fromMidi: () => {
          throw "marked";
        },
      },
    },
  );
  expect(marks).toEqual([
    [65, "hint"],
    [77, "good"],
  ]);
  expect(revealed).not.toHaveBeenCalled();
});
