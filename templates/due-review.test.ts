import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createRandom, mulberry32 } from "../packages/sdk/src/theory/random";
import { fullTheory } from "../packages/sdk/src/theory/theory-full";
import { cutScript, runScript, standIn } from "./cut-script";

/**
 * Something missed before (lab.review) comes back about half the time, but never straight after it was
 * asked: its answer has only just been shown. Each quiz picks its next question here with its one due item
 * on screen and the dice always for a review.
 */
const theory = fullTheory();
const { Note } = theory;
const random = () => ({
  ...createRandom(mulberry32(5)),
  chance: () => true,
});

/** Runs a quiz's own code with stand-ins for the page around it. */
function asked(
  file: string,
  heads: string[],
  after: string,
  call: string,
  scope: Record<string, any>,
) {
  const page: Record<string, any> = {
    lab: standIn({ random: random(), theory, review: scope.review ?? [] }),
    tally: { pick: (pool: unknown[]) => pool.at(-1) },
    challenge: false,
    ...scope,
  };
  const code = heads.map((head) => cutScript(file, head, after)).join("\n");
  return { value: runScript(`${code} ${call}`, page), page };
}

describe("what is due doesn't come back straight after its answer", () => {
  const due = { name: "due", symbol: "m", scale: "x", on: true };
  const other = { name: "other", symbol: "", scale: "y", on: true };

  it.each([
    ["interval-ear.html", "chordsMode", "quality"],
    ["interval-ear.html", "scalesMode", "scale"],
    ["note-reader.html", "intervalsMode", "interval"],
    ["note-reader.html", "scalesMode", "type"],
    ["note-reader.html", "chordsMode", "type"],
  ])("%s, %s", (file, mode, kind) => {
    const { page } = asked(
      file,
      ["function next() {"],
      `function ${mode}(`,
      "next();",
      {
        REVIEW: [due],
        current: { [kind]: due },
        enabled: () => [due, other],
        pool: () => [due, other],
        tonicsFor: () => ["C"],
        makeQuestion: (item: unknown) => ({ [kind]: item }),
      },
    );
    expect(page.current[kind]).toBe(other);
  });

  it("interval-ear.html, intervalsMode: in either direction", () => {
    const third = { name: "major 3rd", semitones: 4 };
    const fifth = { name: "perfect 5th", semitones: 7 };
    const { page } = asked(
      "interval-ear.html",
      ["function next() {"],
      "function intervalsMode(",
      "next();",
      {
        REVIEW: [{ interval: third, direction: "down" }],
        INTERVALS: [third, fifth],
        allowed: () => [4, 7],
        DIRECTION_NAMES: {},
        current: { interval: third, direction: "up" },
        $: () => standIn({ value: "mixed", children: [] }),
      },
    );
    expect(page.current.interval).toBe(fifth);
  });

  it("interval-ear.html, progressionsMode", () => {
    const list = [{ name: "due" }, { name: "other" }];
    const { value } = asked(
      "interval-ear.html",
      ["function makeItem("],
      "function progressionsMode(",
      "return makeItem();",
      {
        review: ["due"],
        reviewNames: ({ name }: { name: string }) => [name],
        STYLES: { pop: { list } },
        MAJOR_KEYS: ["C", "G"],
        upcoming: "pop",
        current: { schema: list[0], tonic: 0 },
        spell: (schema: unknown) => schema,
      },
    );
    expect(value).toBe(list[1]);
  });

  it("note-reader.html, notesMode", () => {
    const { page } = asked(
      "note-reader.html",
      ["function next() {"],
      "function notesMode(",
      "next();",
      {
        reviewFor: () => ["C4"],
        select: { clef: { value: "treble" } },
        pool: ["C4", "D4"],
        target: "C4",
      },
    );
    expect(page.target).toBe("D4");
  });

  it("key-signature-reader.html, both ways", () => {
    // Every question makes its keys afresh, so they're told apart by name.
    const signatures = () => [
      { kind: "sharps", count: 1, major: "G", minor: "E" },
      { kind: "flats", count: 1, major: "F", minor: "D" },
    ];
    const read = asked(
      "key-signature-reader.html",
      ["const reviewName =", "const signatureName =", "function next("],
      "function readMode(",
      "next();",
      {
        review: ["G major"],
        signatures,
        current: { signature: signatures()[0] },
        $: () => standIn({ value: "major" }),
        phone: { matches: false },
      },
    );
    expect(read.page.current.signature.major).toBe("F");
    const keys = () => [
      { tonic: "G", minor: false },
      { tonic: "F", minor: false },
    ];
    const write = asked(
      "key-signature-reader.html",
      ["const reviewName =", "const reviewNames =", "function next("],
      "function writeMode(",
      "next();",
      {
        review: ["G major"],
        pool: keys,
        keyName: ({ tonic }: { tonic: string }) => `${tonic} major`,
        current: keys()[0],
      },
    );
    expect(write.page.current.tonic).toBe("F");
  });

  it("sing-back.html, notes in any octave and intervals", () => {
    const scope = {
      bounds: () => [60, 62],
      REVIEW_NOTES: [48],
      REVIEW: [{ semis: 7, dir: 1 }],
      INTERVAL_LEVELS: [{ semis: [2], dirs: [1] }],
      level: () => 1,
      nameInterval: () => [],
      intervalLabel: (semis: number, dir: number) => `${semis} ${dir}`,
      // The ordinary pick is always 61.
      lab: { random: { ...random(), int: () => 61 }, theory },
    };
    const note = (current: object | null) =>
      asked(
        "sing-back.html",
        ["function makeNote("],
        "",
        "return makeNote();",
        {
          ...scope,
          current,
        },
      ).value.notes[0];
    expect(note(null)).toBe(60);
    expect(note({ mode: "note", notes: [60] })).toBe(61);
    const interval = (current: object | null) =>
      asked(
        "sing-back.html",
        ["function makeInterval("],
        "",
        "return makeInterval();",
        { ...scope, current },
      ).value.label;
    expect(interval(null)).toBe("7 1");
    expect(interval({ label: "7 1" })).toBe("2 1");
  });

  it("staff-writer.html", () => {
    const all = ["due", "other"].map((label) => ({ label, kind: "one" }));
    const { page } = asked(
      "staff-writer.html",
      ["function next("],
      "",
      "next();",
      {
        review: ["Note: due"],
        MODE_WORDS: { note: "Note" },
        mode: "note",
        specs: () => all,
        tallyFor: () => ({ pick: (kinds: string[]) => kinds[0] }),
        realize: () => ({ given: [] }),
        promptFor: () => ({}),
        current: all[0],
      },
    );
    expect(page.current.label).toBe("other");
  });

  it("fretboard-shapes.html, Shapes and Find notes", () => {
    const items = [0, 2].map((chroma) => ({ kind: "notes", chroma }));
    const { value } = asked(
      "fretboard-shapes.html",
      ["const pick =", "const samePlace =", "function makeQuestion("],
      "",
      "return makeQuestion();",
      {
        REVIEW: [items[0]],
        allowed: () => items,
        choose: () => items[1],
        mode: "notes",
        positions: [60, 62, 72].map((midi, fret) => ({
          string: 0,
          fret,
          midi,
        })),
        current: { item: items[0], marks: [{ string: 0, fret: 0, midi: 60 }] },
      },
    );
    expect(value.item).toBe(items[1]);
    const { page } = asked(
      "fretboard-shapes.html",
      ["function next_("],
      "function finderMode(",
      "next_();",
      {
        REVIEW: [{ string: 1, fret: 3 }],
        chosen: { guitar: [1] },
        instrumentId: "guitar",
        tuning: [40, 45],
        current: { string: 1, fret: 3, midi: 48 },
        $: () => standIn({ value: 12, checked: false, children: [] }),
      },
    );
    expect(page.current.fret).not.toBe(3);
  });

  it("keyboard-shapes.html", () => {
    const [third, sixth] = ["major 3rd", "minor 6th"].map((label) => ({
      kind: "intervals",
      label,
    }));
    const { value } = asked(
      "keyboard-shapes.html",
      ["function pickItem("],
      "",
      "return pickItem();",
      {
        allowed: () => [third, sixth],
        REVIEW: [third],
        mode: "intervals",
        current: { item: third },
      },
    );
    expect(value).toBe(sixth);
  });
});

describe("Shapes: what is marked, for a screen reader", () => {
  const next = (file: string, heads: string[], scope: Record<string, any>) => {
    const marked = { textContent: "" };
    asked(file, [...heads, "function next("], "", "next();", {
      $: (id: string) =>
        id === "marked" ? marked : standIn({ children: [], value: "letter" }),
      ...scope,
    });
    return marked.textContent;
  };
  it("the strings and frets", () => {
    expect(
      next(
        "fretboard-shapes.html",
        ["const strings =", "const fretted =", "const where ="],
        {
          instrument: { tuning: ["E2", "A2", "D3", "G3", "B3", "E4"] },
          makeQuestion: () => ({
            marks: [
              { string: 1, fret: 3 },
              { string: 2, fret: 0 },
            ],
          }),
          mode: "intervals",
        },
      ),
    ).toBe("Marked: string 5, fret 3; string 4, open.");
  });
  it("the keys by their own names, not the shape's spelling", () => {
    const keys = (direction: string) =>
      next("keyboard-shapes.html", [], {
        Note,
        makeQuestion: () => ({ midis: [60, 63], names: ["C", "D#"], item: {} }),
        mode: "intervals",
        direction,
      });
    expect(keys("name")).toBe("Marked: C4, E♭4.");
    // Building it, the keys are for the musician to find.
    expect(keys("build")).toBe("");
  });
});

const template = (file: string) =>
  readFileSync(new URL(file, import.meta.url), "utf8");

describe("a merged tool, choosing another mode", () => {
  it.each([
    "chromatic-tuner.html",
    "fretboard-shapes.html",
    "interval-ear.html",
    "key-signature-reader.html",
    "note-reader.html",
    "sight-reading-listen.html",
  ])("%s keeps what the last one had waiting", (file) => {
    const said: string[] = [];
    const old: Record<string, any> = {
      ...{ alive: true, offs: [], intervals: [], timeouts: [] },
      ...{ observers: [], parts: [] },
      leave: () => old.alive && said.push("saved"),
    };
    const scope: Record<string, any> = {
      active: old,
      // Stopped while the mode still listens, so its Stop can report.
      realLab: standIn({
        clock: { stop: () => old.alive && said.push("result") },
      }),
      window: standIn({ MutationObserver: class {} }),
    };
    try {
      runScript(
        `${cutScript(file, /function start\((name|read)\) \{/.exec(template(file))![0])} start("other");`,
        scope,
      );
    } catch {
      // Only the leaving counts here: the next mode isn't there to start.
    }
    expect(said).toEqual(["saved", "result"]);
    expect(old.alive).toBe(false);
  });

  it.each(["intervalsMode", "chordsMode", "scalesMode"])(
    "Staff Reader, %s: a challenge just finished keeps its result",
    (mode) => {
      const __mode: { leave?: () => void } = {};
      const ended: boolean[] = [];
      const scope: Record<string, any> = {
        __mode,
        challenge: { asked: 19 },
        endChallenge: (finished: boolean) => ended.push(finished),
      };
      runScript(
        cutScript("note-reader.html", "__mode.leave =", `function ${mode}(`),
        scope,
      );
      __mode.leave!();
      expect(ended).toEqual([]);
      scope.challenge = { asked: 20 };
      __mode.leave!();
      expect(ended).toEqual([true]);
    },
  );

  it.each(["shapesMode", "finderMode"])(
    "Fretboard Shapes, %s: a save on its way goes at once",
    (mode) => {
      const __mode: { leave?: () => void } = {};
      let saves = 0;
      const scope = { __mode, saveTimer: 0, saveNow: () => (saves += 1) };
      runScript(
        cutScript(
          "fretboard-shapes.html",
          "__mode.leave =",
          `function ${mode}(`,
        ),
        scope,
      );
      __mode.leave!();
      expect(saves).toBe(0);
      scope.saveTimer = 5;
      __mode.leave!();
      expect(saves).toBe(1);
    },
  );

  it("Tuner: a note being held counts up to the change", () => {
    const __mode: { leave?: () => void } = {};
    let finished = 0;
    const scope: Record<string, any> = {
      __mode,
      holdStart: null,
      finishHold: () => (finished += 1),
    };
    runScript(cutScript("chromatic-tuner.html", "__mode.leave ="), scope);
    __mode.leave!();
    expect(finished).toBe(0);
    scope.holdStart = 1;
    __mode.leave!();
    expect(finished).toBe(1);
  });

  it.each([
    ["tunesMode", "finish"],
    ["waitMode", "finishTime"],
  ])(
    "Play It as Written, %s: a run played to its end is scored, one cut short isn't",
    (mode, finish) => {
      const __mode: { leave?: () => void } = {};
      let scored = 0;
      const scope: Record<string, any> = {
        __mode,
        listening: true,
        reachedEnd: false,
        setting: { timing: { value: "beat" } },
        lab: { clock: { running: false } },
        [finish]: () => (scored += 1),
      };
      runScript(
        cutScript(
          "sight-reading-listen.html",
          "__mode.leave =",
          `function ${mode}(`,
        ),
        scope,
      );
      __mode.leave!();
      expect(scored).toBe(0);
      scope.reachedEnd = true;
      __mode.leave!();
      expect(scored).toBe(1);
    },
  );
});

it("Vocal Warm-Ups: names every exercise and the whole range sung", () => {
  let sent: Record<string, any> = {};
  const low = { label: "Siren", low: 48, high: 67, bpm: 70 };
  const high = { label: "Lip trill", low: 53, high: 72, bpm: 80 };
  runScript(
    `${cutScript("vocal-warm-ups.html", "function report()")} report();`,
    {
      sung: [low, low, high],
      completed: 3,
      topKey: 65,
      range: high,
      exercise: () => high,
      $: () => ({ value: 80 }),
      keyName: () => "F major",
      noteName: String,
      lab: { result: (r: typeof sent) => (sent = r) },
    },
  );
  expect(sent.summary).toBe(
    "3 warm-up steps (Siren, Lip trill), up to F major, range 48–72",
  );
  expect(sent.reps).toBe(3);
});

describe("a count of one is said as one", () => {
  it.each([
    ["interval-ear.html", "intervalsMode", "of 1 interval,"],
    ["interval-ear.html", "chordsMode", "of 1 chord,"],
    ["interval-ear.html", "scalesMode", "of 1 scale,"],
    ["interval-ear.html", "progressionsMode", "of 1 loop named"],
    ["note-reader.html", "notesMode", "of 1 note right"],
    ["note-reader.html", "intervalsMode", "of 1 interval right"],
    ["note-reader.html", "chordsMode", "of 1 chord right"],
    ["note-reader.html", "scalesMode", "of 1 scale right"],
    ["key-signature-reader.html", "readMode", "of 1 key signature right"],
    ["key-signature-reader.html", "writeMode", "of 1 key signature right"],
    ["keyboard-shapes.html", "", "of 1 shape right"],
    ["fretboard-shapes.html", "finderMode", "of 1 note,"],
  ])("%s %s", (file, mode, words) => {
    // The summary alone, with one question asked.
    const from = template(file).indexOf(mode && `function ${mode}(`);
    const code = template(file).slice(from);
    const [summary] = /`\$\{(correct|firstTry)\} of \$\{[^\n]*?`(?=,\n)/.exec(
      code,
    )!;
    const said = runScript(`return ${summary};`, {
      ...{ correct: 1, firstTry: 1, attempts: 1, total: 1 },
      ...{ avg: null, raced: "", topChallenge: 0 },
      sessionBest: 1,
    });
    expect(said).toContain(words);
  });
});
