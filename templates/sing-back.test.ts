import { describe, expect, it, vi } from "vitest";
import { createRandom, mulberry32 } from "../packages/sdk/src/theory/random";
import { fullTheory } from "../packages/sdk/src/theory/theory-full";
import { cutScript, runScript, standIn } from "./cut-script";

const FILE = "sing-back.html";
const theory = fullTheory();
const { Note, Interval } = theory;
const cut = (head: string) => cutScript(FILE, head);

/** The page's fields by id, each just a value and some text. */
function page() {
  const elements: Record<string, any> = {};
  return (id: string) =>
    (elements[id] ??= {
      textContent: "",
      value: "",
      checked: false,
      hidden: false,
      setAttribute(name: string, value: string) {
        this[name] = value;
      },
    });
}

interface Question {
  mode: string;
  level: number;
  notes: number[];
  names: string[];
  label: string;
}

/** Everything that makes a question, at one range and level. */
function maker(range: string, level: number, seed = 1) {
  return runScript(
    `${cut("const INTERVAL_LEVELS =")} ${cut("const MELODY_LEVELS =")} ${cut("const SCALES =")}
     ${cut("const TONICS =")} ${cut("const intervalLabel =")} ${cut("const bounds =")}
     ${cut("const plainness =")} ${cut("function nameFrom(")} ${cut("function nameInterval(")}
     ${cut("function makeInterval(")} ${cut("function makeMelody(")}
     return { nameInterval, nameFrom, makeInterval, makeMelody, TONICS, SCALES };`,
    {
      lab: { theory, random: createRandom(mulberry32(seed)) },
      select: { range: { value: range } },
      level: () => level,
      REVIEW: [],
    },
  ) as {
    nameInterval(first: number, semis: number): [string, string];
    nameFrom(from: string, semis: number): string;
    makeInterval(): Question;
    makeMelody(): Question;
    TONICS: Record<"major" | "minor", string[]>;
  };
}

const letters = (a: string, b: string) => {
  const place = (name: string) =>
    "CDEFGAB".indexOf(name[0]!) + 7 * Number(name.at(-1));
  return Math.abs(place(b) - place(a));
};

describe("Sing-Back: an interval is written as it is named", () => {
  const { nameInterval } = maker("55-67", 1);
  it("spells the ones people know", () => {
    expect(nameInterval(60, 3)).toEqual(["C4", "Eb4"]);
    expect(nameInterval(60, -4)).toEqual(["C4", "Ab3"]);
    expect(nameInterval(64, 4)).toEqual(["E4", "G#4"]);
    expect(nameInterval(61, 3)).toEqual(["C#4", "E4"]);
    expect(nameInterval(61, 4)).toEqual(["Db4", "F4"]);
    expect(nameInterval(70, 5)).toEqual(["Bb4", "Eb5"]);
    expect(nameInterval(59, 1)).toEqual(["B3", "C4"]);
    expect(nameInterval(59, 6)).toEqual(["B3", "F4"]);
    expect(nameInterval(53, 6)).toEqual(["F3", "B3"]);
  });

  it("from every note, up and down, on the right letter with nothing doubled or odd", () => {
    // Letters from one note to the other: a second is 1, a third 2 …; a tritone is a 4th or a 5th.
    const steps = [0, 1, 1, 2, 2, 3, [3, 4], 4, 5, 5, 6, 6, 7];
    for (let first = 48; first < 60; first++)
      for (let size = 1; size <= 12; size++)
        for (const way of [1, -1]) {
          const [a, b] = nameInterval(first, size * way);
          const what = `${a} ${b}`;
          expect(Note.midi(a), what).toBe(first);
          expect(Note.midi(b), what).toBe(first + size * way);
          expect([steps[size]].flat(), what).toContain(letters(a, b));
          expect(what).not.toMatch(/##|bb|E#|B#|Cb|Fb/);
        }
  });
});

describe("Sing-Back: melodies", () => {
  const RANGES = ["48-60", "55-67", "60-74", "40-64", "36-84"];
  const many = (range: string, level: number, count = 400) => {
    const { makeMelody } = maker(range, level, level * 31);
    return Array.from({ length: count }, makeMelody);
  };

  it("stay inside the range chosen, at every level", () => {
    for (const range of RANGES) {
      const [low, high] = range.split("-").map(Number) as [number, number];
      for (const level of [1, 2, 3, 4, 5])
        for (const { notes } of many(range, level)) {
          expect(Math.min(...notes)).toBeGreaterThanOrEqual(low);
          expect(Math.max(...notes)).toBeLessThanOrEqual(high);
        }
    }
  });

  it("never sound the same note twice running", () => {
    for (const { notes } of many("55-67", 5, 6000))
      notes.slice(1).forEach((n, i) => expect(n).not.toBe(notes[i]));
  });

  it("never leap more than an octave, so every note has a name", () => {
    for (const { notes, names } of many("36-84", 5, 20000)) {
      notes.slice(1).forEach((n, i) => {
        expect(Math.abs(n - notes[i]!)).toBeLessThanOrEqual(12);
      });
      expect(names.every(Boolean)).toBe(true);
    }
    // 20,000 melodies: slow on a busy computer.
  }, 30_000);

  it("are spelled in their key, every key", () => {
    const keys = new Set<string>();
    for (const [level, mode] of [
      [3, "major"],
      [4, "minor"],
    ] as const) {
      const { TONICS } = maker("36-84", level);
      const scales = TONICS[mode].map((t) => [
        t,
        theory.Scale.get(`${t} ${mode}`).notes,
      ]);
      for (const { notes, names } of many("36-84", level, 1500)) {
        expect(names.map((name) => Note.midi(name))).toEqual(notes);
        const fits = scales.filter(([, scale]) =>
          names.every((name) => scale!.includes(Note.pitchClass(name))),
        );
        expect(fits.length, names.join(" ")).toBeGreaterThan(0);
        if (fits.length === 1) keys.add(`${fits[0]![0]} ${mode}`);
      }
    }
    expect(keys.size).toBe(24);
  });

  it("writes a changed note as a neighbour of the ones beside it", () => {
    for (const { notes, names } of many("55-67", 5, 3000)) {
      expect(names.map((name) => Note.midi(name))).toEqual(notes);
      expect(names.join(" ")).not.toMatch(/##|bb/);
    }
    const { nameFrom } = maker("55-67", 5);
    expect(nameFrom("C4", 3)).toBe("Eb4");
    expect(nameFrom("D4", -1)).toBe("C#4");
    expect(nameFrom("E4", -3)).toBe("C#4");
    expect(Interval.distance("C4", nameFrom("C4", 1))).toBe("2m");
  });
});

describe("Sing-Back: rights and misses in a row", () => {
  /** finish() with a question already sung: `right` or not. */
  function drill(mode: string, levels: Record<string, number>) {
    const $ = page();
    $("adapt").checked = true;
    const select: Record<string, any> = {
      mode: { value: mode },
      tolerance: { value: "25" },
      range: { value: "55-67" },
      level: { value: "" },
    };
    const listeners: Record<string, () => void> = {};
    for (const [key, field] of Object.entries(select))
      field.addEventListener = (_: string, handler: () => void) =>
        (listeners[key] = handler);
    const scope: Record<string, any> = {
      $,
      select,
      levels,
      bests: { interval: 0, melody: 0, note: 0 },
      lab: { theory, announce: () => {}, save: () => {} },
      streak: 0,
      misses: 0,
      tries: 0,
      right: 0,
      centsOff: [],
      missed: new Map(),
      recordingTake: false,
      preferences: () => ({}),
    };
    const { finish } = runScript(
      `${cut("for (const [key, element] of Object.entries(select))")}
       ${cut("const level =")} ${cut("function judge(")} ${cut("const askedNames =")}
       ${cut("const pretty =")} ${cut("const nameOf =")} ${cut("const sungName =")}
       ${cut("function finish(")} return { finish };`,
      scope,
    );
    return {
      scope,
      $,
      answer(asked: string, level: number, right: boolean) {
        scope.current = {
          mode: asked,
          level,
          notes: [60, 63],
          names: ["C4", "Eb4"],
          label: "minor 3rd up",
        };
        scope.sung = right ? [60, 63] : [60, 61];
        finish();
      },
      change(key: string, value: string) {
        select[key].value = value;
        listeners[key]!();
      },
    };
  }

  it("two misses on intervals don't count against melodies", () => {
    const levels = { interval: 1, melody: 4 };
    const it = drill("interval", levels);
    it.answer("interval", 1, false);
    it.answer("interval", 1, false);
    it.change("mode", "melody");
    it.answer("melody", 4, false);
    expect(levels.melody).toBe(4);
    it.answer("melody", 4, false);
    expect(levels.melody).toBe(3);
  });

  it("start again at a level chosen by hand", () => {
    const levels = { interval: 2, melody: 1 };
    const it = drill("interval", levels);
    it.answer("interval", 2, true);
    it.answer("interval", 2, true);
    it.change("level", "4");
    it.answer("interval", 4, true);
    expect(levels.interval).toBe(4);
    expect(it.scope.streak).toBe(1);
  });

  it("a question answered after the level changed counts for its own level only", () => {
    const levels = { interval: 1, melody: 1 };
    const it = drill("interval", levels);
    it.change("level", "5");
    it.answer("interval", 1, true);
    expect(it.scope.bests.interval).toBe(1);
    expect(it.scope.streak).toBe(0);
  });

  it("names what was sung in the question's flats", () => {
    const it = drill("interval", { interval: 1, melody: 1 });
    it.answer("interval", 1, false);
    expect(it.$("verdict").textContent).toContain("E♭4 came out as D♭4");
    expect(it.$("staff").notes).toBe("C4 Eb4");
  });
});

it("Sing-Back: Skip and Hear it again silence the melody still playing first", () => {
  const calls: string[] = [];
  const sequence = vi.fn(() => {
    calls.push("play");
    return 1;
  });
  runScript(`${cut("function play(")} play();`, {
    $: page(),
    asked: 0,
    current: { mode: "interval", notes: [60, 63], names: ["C4", "Eb4"] },
    micError: "off",
    gapFor: () => 0.9,
    lab: {
      clock: { now: () => 0 },
      sound: { sequence, cancelScheduled: () => calls.push("silence") },
    },
  });
  expect(calls).toEqual(["silence", "play"]);
});

describe("Sing-Back: a take asked for while the microphone still opens", () => {
  const setup = () => {
    const opened: (() => void)[] = [];
    const stop = vi.fn(async () => null);
    const scope: Record<string, any> = {
      ...{ lastTake: null, recordingTake: false, starting: 0 },
      current: { label: "a fifth", notes: [60, 67] },
      $: page(),
      lab: {
        takes: {
          record: () => new Promise<void>((resolve) => opened.push(resolve)),
          stop,
        },
      },
    };
    scope.$("record").checked = true;
    const { startTake, endTake } = runScript(
      `let opening = Promise.resolve(); ${cut("async function endTake(")} ${cut("async function startTake(")} ${cut("async function openTake(")}
       return { startTake, endTake };`,
      scope,
    );
    return { opened, stop, scope, startTake, endTake };
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  it("ends at once when Stop came first", async () => {
    const { opened, stop, scope, startTake, endTake } = setup();
    const started = startTake(1);
    await settle();
    await endTake(null);
    opened[0]!();
    await started;
    expect(stop).toHaveBeenCalledOnce();
    expect(scope.recordingTake).toBeFalsy();
  });
  it("gives way to the next question's take", async () => {
    const { opened, stop, scope, startTake } = setup();
    void startTake(1);
    await settle();
    const second = startTake(2);
    await settle();
    expect(opened).toHaveLength(1);
    opened[0]!();
    await settle();
    opened[1]!();
    await second;
    expect(stop).toHaveBeenCalledOnce();
    expect(scope.recordingTake).toBe(scope.current);
  });
});

describe("Sing-Back: pressed again while the take is being saved", () => {
  /** A question being answered and recorded; `saved` lets the app finish saving the take. */
  function recording() {
    let saved = (_: string) => {};
    const first = { mode: "interval", notes: [60, 63], label: "minor 3rd up" };
    const scope: Record<string, any> = {
      $: page(),
      asked: 1,
      starting: 1,
      listening: true,
      segment: [],
      current: first,
      recordingTake: first,
      lastTake: null,
      skippedText: "",
      askedNames: () => ["C4", "Eb4"],
      pretty: (name: string) => name,
      buttons: vi.fn(),
      next: vi.fn(),
      lab: {
        announce: () => {},
        mic: { stop: vi.fn() },
        sound: { cancelScheduled: vi.fn() },
        takes: {
          stop: () => new Promise<string>((done) => (saved = done)),
          setData: vi.fn(async () => {}),
          note: async () => {},
        },
      },
    };
    const run = runScript(
      `${cut("async function endTake(")} ${cut("async function stop(")} ${cut("async function skip(")}
       return { endTake, stop, skip };`,
      scope,
    ) as Record<"stop" | "skip", () => Promise<void>> & {
      endTake(results: unknown): Promise<void>;
    };
    return { scope, first, saved: () => saved("take-1"), ...run };
  }

  it("Stop then Start: the new run keeps its question and its microphone", async () => {
    const { scope, stop, saved } = recording();
    const stopping = stop();
    const second = { notes: [67] };
    scope.asked += 1; // Start
    scope.current = second;
    saved();
    await stopping;
    expect(scope.current).toBe(second);
    expect(scope.lab.mic.stop).not.toHaveBeenCalled();
  });

  it("Stop alone closes the microphone once the take is saved", async () => {
    const { scope, stop, saved } = recording();
    const stopping = stop();
    expect(scope.current).toBeNull();
    saved();
    await stopping;
    expect(scope.lab.mic.stop).toHaveBeenCalledOnce();
    expect(scope.lab.sound.cancelScheduled).toHaveBeenCalledOnce();
  });

  it("Skip then Stop: no new question", async () => {
    const { scope, skip, stop, saved } = recording();
    const skipping = skip();
    const stopping = stop();
    saved();
    await Promise.all([skipping, stopping]);
    expect(scope.next).not.toHaveBeenCalled();
  });

  it("a take keeps the question it answers, though Next asked another", async () => {
    const { scope, first, endTake, saved } = recording();
    const ending = endTake([]);
    scope.current = { notes: [67] };
    saved();
    await ending;
    expect(scope.lab.takes.setData).toHaveBeenCalledWith("take-1", {
      targets: first.notes,
      results: [],
    });
    expect(scope.lastTake).toEqual({ take: "take-1", question: first });
  });
});

describe("Sing Back: what it reports", () => {
  /** Answers questions of the given kinds, each right or wrong, and gives the last report. */
  function report(...answers: [mode: string, label: string, ok: boolean][]) {
    const $ = page();
    const select = { mode: { value: "" }, tolerance: { value: "25" } };
    const result = vi.fn();
    const scope: Record<string, any> = {
      ...{ $, select, tries: 0, right: 0, streak: 0, misses: 0 },
      centsOff: [],
      missed: new Map(),
      bests: { interval: 0, melody: 0, note: 0 },
      levels: { interval: 1, melody: 1 },
      sung: [],
      askedNames: () => ["C4"],
      verb: () => "sing",
      judge: () => [{ ok: scope.ok, sung: 60, cents: 0 }],
      lab: standIn({ result }),
    };
    const finish = runScript(
      `${[
        "const answeredRight =",
        "const kinds =",
        "const levelled =",
        "const level =",
        "function report(",
        "function finish(",
      ]
        .map(cut)
        .join("\n")} return finish;`,
      scope,
    );
    for (const [mode, label, ok] of answers) {
      select.mode.value = mode;
      Object.assign(scope, { ok, current: { mode, label, notes: [60] } });
      finish();
    }
    return result.mock.lastCall![0];
  }

  it("the notes and intervals sung right, so routines stop bringing them back", () => {
    expect(
      report(
        ["interval", "perfect 4th down", true],
        ["interval", "major 3rd up", true],
        ["interval", "major 3rd up", false],
        ["melody", "major melody, 4 notes", true],
      ),
    ).toMatchObject({
      missed: ["major 3rd up"],
      correctItems: ["perfect 4th down"],
    });
  });

  it("says one note and one cent", () => {
    let summary = "";
    runScript(`${cut("function report(")} report();`, {
      ...{ centsOff: [1], tries: 1, right: 1, verb: () => "sing" },
      kinds: new Set(["note"]),
      missed: new Map(),
      answeredRight: new Set(),
      bests: {},
      levelled: () => false,
      select: { tolerance: { value: "25" } },
      lab: { result: (r: { summary: string }) => (summary = r.summary) },
    });
    expect(summary).toContain("1 of 1 note sung in tune");
    expect(summary).toContain("1 cent off on average");
  });

  it("names the kind only when every try was that kind", () => {
    const notes = report(["note", "C4", true], ["note", "D4", true]).summary;
    expect(notes).toMatch(/^2 of 2 notes sung in tune/);
    const mixed = report(["note", "C4", true], ["melody", "x", true]).summary;
    expect(mixed).toMatch(/^2 of 2 sung in tune/);
  });
});

describe("Sing-Back: the microphone goes off", () => {
  function goesOff(over: Record<string, unknown>, answered = false) {
    let changed: (on: boolean) => void = () => {};
    const scope: Record<string, any> = {
      $: page(),
      current: { notes: [60] },
      asked: 1,
      listening: true,
      segment: [],
      micError: "",
      buttons: vi.fn(),
      endTake: vi.fn(),
      lab: {
        mic: { onChange: (then: typeof changed) => (changed = then) },
        sound: { cancelScheduled: vi.fn() },
      },
      ...over,
    };
    scope.$("start").playing = true;
    scope.$("skip").disabled = answered;
    runScript(cut("lab.mic.onChange((on) =>"), scope);
    changed(false);
    return scope;
  }
  it("closes the open question without counting it", () => {
    const scope = goesOff({});
    expect([scope.listening, scope.asked]).toEqual([false, 2]);
    expect(scope.buttons).toHaveBeenCalledWith("idle");
    expect(scope.$("verdict").textContent).toContain("doesn't count");
  });
  it("leaves an answered question's verdict, and Hear it again doesn't listen", () => {
    const scope = goesOff({ listening: false }, true);
    expect(scope.asked).toBe(1);
    expect(scope.micError).not.toBe("");
  });
  it("says nothing when Stop turned it off", () => {
    expect(goesOff({ current: null }).micError).toBe("");
  });
});

it("Sing-Back: a wrong note doesn't make the right ones around it wrong", () => {
  const judge = runScript(`${cut("function judge(")} return judge;`, {}) as (
    targets: number[],
    notes: number[],
    tolerance: number,
  ) => { ok: boolean; sung: number | null }[];
  const right = (targets: number[], notes: number[]) =>
    judge(targets, notes, 25).map((r) => r.ok);
  // E4 C4 G4 asked: A3 C4 G4 sung, there and an octave down.
  expect(right([64, 60, 67], [57, 60, 67])).toEqual([false, true, true]);
  expect(right([64, 60, 67], [45, 48, 55])).toEqual([false, true, true]);
  expect(right([60, 67], [67, 67])).toEqual([false, true]);
  // One octave for the whole answer, the first note's when nothing else tells.
  expect(right([60, 72], [60, 60])).toEqual([true, false]);
  expect(judge([60, 67], [49, 49], 25).map((r) => r.sung)).toEqual([61, 61]);
  expect(judge([60, 67], [48], 25)[1]).toMatchObject({ sung: null, ok: false });
  expect(right([60, 67], [])).toEqual([false, false]);
});
