import { describe, expect, it, vi } from "vitest";
import {
  parseTab,
  writeTab,
  type TabNote,
} from "../packages/sdk/src/ui/tab-model";
import { cutScript, runScript } from "./cut-script";

const FILE = "tab-riff-trainer.html";

/** Undo takes back edits to the tab on screen, so another tab on screen starts with nothing to undo. */
describe("Tab & Riff Trainer: Undo belongs to one tab", () => {
  const run = (head: string, then: string) => {
    const undone = ["an edit to the tab that was on screen"];
    let press = () => {};
    const button = {
      addEventListener: (_: string, handler: () => void) => (press = handler),
    };
    const tab = { id: "b", name: "My tab 2", tab: "0-3" };
    const mine = [{ id: "a", name: "My tab 1", tab: "5-7" }, tab];
    runScript(`${cutScript(FILE, head)} ${then}`, {
      undone,
      mine,
      deleted: tab,
      own: () => tab,
      deleteTab: button,
      $: () => button,
      setTimeout: () => 1,
      clearTimeout: () => {},
    });
    press();
    return undone;
  };

  it("after a tab is deleted", () => {
    expect(run('deleteTab.addEventListener("click"', "")).toEqual([]);
  });
  it("after a deleted tab comes back", () => {
    expect(run('$("undo-delete").addEventListener("click"', "")).toEqual([]);
  });
  it("after Write opens the last tab written", () => {
    expect(run("function openOwn() {", "openOwn();")).toEqual([]);
  });
});

describe("Tab & Riff Trainer: a passage without tab of its own", () => {
  const tabOf = (passage: object): { tab: string } =>
    runScript(`${cutScript(FILE, "function tabOf(")} return tabOf(passage);`, {
      passage,
      lab: { theory: { noteName: (midi: number) => `n${midi}` } },
    });
  const measures = [0, 4, 8].map((start) => ({ start, length: 4 }));
  const note = (start: number, length: number, pitch = 64) => ({
    start,
    length,
    pitches: [pitch],
    measure: Math.floor(start / 4),
  });
  /** How long each bar of the tab is. */
  const bars = (tab: string) =>
    tab.split("|").map((bar) =>
      bar
        .trim()
        .split(" ")
        .reduce((sum, word) => sum + Number(word.split(":")[1]), 0),
    );

  it("fills every bar: voices that overlap, a note held over the bar, a bar of rest", () => {
    const { tab } = tabOf({
      measures,
      notes: [note(0, 4), note(1, 1, 60), note(3, 3, 62), note(9, 1)],
    });
    expect(bars(tab)).toEqual([4, 4, 4]);
    expect(tab).toBe("n64:1 n60:1 z:1 n62:1 | -:2 z:2 | z:1 n64:1 z:2");
  });
  it("writes triplets that add up", () => {
    const third = 1 / 3;
    const { tab } = tabOf({
      measures: measures.slice(0, 1),
      notes: [0, 1, 2].map((i) => note(i * third, third)),
    });
    expect(bars(tab)[0]).toBeCloseTo(4, 4);
    expect(tab.split(" ").filter((word) => word.startsWith("z"))).toEqual([
      "z:3",
    ]);
  });
});

describe("Tab & Riff Trainer: a copy of a score keeps its bars", () => {
  const setup = [
    "function perBar(",
    "function barOf(",
    "const clockBar =",
    "function pickup(",
  ]
    .map((head) => cutScript(FILE, head))
    .join("\n");
  /** What "Make my copy" saves for a score in `beats`/`unit`, and the meter its clock counts. */
  function copy(beats: number, unit: number, first?: number) {
    const whole = (beats * 4) / unit;
    const lengths = [first ?? whole, whole, whole];
    let start = 0;
    const measures = lengths.map((length) => {
      const measure = { start, length, meter: { beats, unit } };
      start += length;
      return measure;
    });
    const saved: Record<string, any>[] = [];
    let press = () => {};
    const { bar, clock } = runScript(
      `${setup} ${cutScript(FILE, '$("copy").addEventListener(')}
       press();
       return { bar: perBar(), clock: clockBar(perBar()) ?? 4 };`,
      {
        $: () => ({
          value: "score",
          addEventListener: (_: string, copyIt: () => void) => (press = copyIt),
        }),
        press: () => press(),
        setMode: () => {},
        passage: { title: "Jig", measures },
        // The copy, once saved, is the riff on screen.
        current: () =>
          saved[0] ?? { name: "", tab: "", meter: { beats, unit } },
        own: () => saved[0],
        addTab: (made: Record<string, any>) => saved.push({ ...made }),
        tab: {
          // One note to a bar, each as long as its bar.
          notes: lengths.map((length) => ({
            positions: [{ string: 1, fret: 0 }],
            beats: length,
          })),
          text: (notes: TabNote[], options: { bar: number }) =>
            writeTab(notes, options.bar),
        },
      },
    ) as { bar: number; clock: number };
    return { bar, clock, tab: saved[0]!.tab as string };
  }

  it.each([
    // beats, unit, a bar in quarter notes, what the clock counts
    [2, 4, 2, 2],
    [3, 4, 3, 3],
    [4, 4, 4, 4],
    [5, 4, 5, 5],
    [6, 8, 3, 3],
    [3, 8, 1.5, 3],
    [9, 8, 4.5, 9],
    [12, 8, 6, 6],
    [7, 8, 3.5, 7],
    [2, 2, 4, 4],
    [3, 2, 6, 6],
  ])("%i/%i", (beats, unit, bar, clock) => {
    const made = copy(beats, unit);
    expect(made).toMatchObject({ bar, clock });
    // A bar line after each of the three bars, and none inside them.
    const word = parseTab(made.tab).filter((t) => t.kind !== "bar");
    expect(word.map((t) => t.beats)).toEqual([bar, bar, bar]);
    expect(made.tab.match(/[|]/g)).toHaveLength(3);
    // A short first bar gets the rest that fills it.
    const [rest, first] = parseTab(copy(beats, unit, 0.5).tab);
    expect(rest).toEqual({ kind: "rest", beats: bar - 0.5 });
    expect(first).toMatchObject({ kind: "note", beats: 0.5 });
  });

  it("opens a copy saved before that as it always did", () => {
    const perBar = (riff: object) =>
      runScript(`${setup} return perBar();`, { current: () => riff });
    expect(perBar({ meter: { beats: 6, unit: 8 } })).toBe(4);
    expect(perBar({ meter: { beats: 3, unit: 4 } })).toBe(3);
    expect(perBar({})).toBe(4);
  });
});

describe("Tab & Riff Trainer: natural harmonics", () => {
  const tuning = "E2 A2 D3 G3 B3 E4";
  const midi: Record<string, number> = { E4: 64, A2: 45 };
  const sounds = (tab: string, capo = 0): number => {
    const token = parseTab(tab, { tuning, capo })[0] as any;
    return runScript(
      `${cutScript(FILE, "const HARMONICS =")} ${cutScript(FILE, "function sounds(")} return sounds(p);`,
      {
        p: token.positions[0],
        tuningOf: () => tuning,
        capo: () => capo,
        lab: { theory: { Note: { midi: (name: string) => midi[name] } } },
      },
    );
  };
  it.each([
    [12, 12],
    [7, 19],
    [19, 19],
    [5, 24],
    [24, 24],
    [4, 28],
    [9, 28],
  ])("fret %i sounds %i half steps above the open string", (fret, above) => {
    expect(sounds(`${fret}@1n`)).toBe(64 + above);
    expect(sounds(`${fret}@5n`, 2)).toBe(47 + above);
  });
  it("leaves fretted notes where they are", () => {
    expect(sounds("7@1")).toBe(71);
  });
});

describe("Tab & Riff Trainer: one riff's results", () => {
  it("keeps a best for each riff, the old one with the riff it was saved with", async () => {
    const opened = async (saved: object) => {
      const scope: Record<string, any> = {
        lab: {
          settings: { preset: false, values: { riff: "pentatonic", bpm: 80 } },
          load: async () => saved,
        },
        RIFFS: {},
        load: vi.fn(),
      };
      runScript(cutScript(FILE, "lab.load().then("), scope);
      await vi.waitFor(() => expect(scope.load).toHaveBeenCalled());
      return scope.bests;
    };
    const old = { counted: true, riff: "gallop", bestBpm: 120 };
    expect(await opened(old)).toEqual({ gallop: 120 });
    const now = { ...old, bests: { gallop: 90, basswalk: 70 } };
    expect(await opened(now)).toEqual(now.bests);
  });

  it("calls off a start still loading its sound when the mode changes", async () => {
    let pressed = "false";
    let loaded = () => {};
    const started = vi.fn(async () => {});
    const button = {
      getAttribute: () => pressed,
      setAttribute: (_: string, value: string) => (pressed = value),
    };
    const scope: Record<string, any> = {
      lab: {
        clock: {
          running: false,
          stop: () => {},
          start: started,
          setMeter: () => {},
          setRange: () => {},
        },
        sound: {
          isLoaded: () => false,
          load: () => new Promise<void>((done) => (loaded = done)),
        },
      },
      $: (id: string) => (id === "start" ? button : { dataset: {} }),
      playable: () => true,
      audible: () => true,
      own: () => null,
      perBar: () => 4,
      span: () => ({ from: 0, to: 4 }),
    };
    const { start, setMode } = runScript(
      `${[
        "const wanted =",
        "function showStart(",
        "let starts =",
        "async function start(",
        "function setMode(",
      ]
        .map((head) => cutScript(FILE, head))
        .join("\n")} return { start, setMode };`,
      scope,
    );
    const starting = start();
    setMode("practice");
    expect(pressed).toBe("false");
    loaded();
    await starting;
    expect(started).not.toHaveBeenCalled();
  });
});

describe("Tab & Riff Trainer: the click's accent", () => {
  const accents = (riff: string, lengths: number[], beats = 4, unit = 4) => {
    let start = 0;
    const measures = lengths.map((length) => {
      const measure = { start, length, meter: { beats, unit } };
      start += length;
      return measure;
    });
    const accented = runScript(
      `${cutScript(FILE, "function pickup(")} ${cutScript(FILE, "function accented(")} return accented;`,
      {
        $: () => ({ value: riff }),
        passage: { measures },
        perBar: () => 4,
      },
    );
    return Array.from({ length: 9 }, (_, n) => n).filter((n) =>
      accented(Math.floor(n / 4), n % 4),
    );
  };
  it("falls on a score's own bars after a pickup, and on every bar of a riff", () => {
    expect(accents("score", [1, 4, 4])).toEqual([1, 5]);
    expect(accents("score", [4, 4])).toEqual([0, 4]);
    expect(accents("blues", [1, 4, 4])).toEqual([0, 4, 8]);
    // An eighth note before the first bar: the beat after each bar line.
    expect(accents("score", [0.5, 4, 4])).toEqual([1, 5]);
    // 6/8 is three quarter notes long: its first bar is whole.
    expect(accents("score", [3, 3, 3], 6, 8)).toEqual([0, 3, 6]);
  });
});

describe("Tab & Riff Trainer: a tempo changed while the sound loads", () => {
  it("is the one it plays at", async () => {
    const tempo = { value: 60 };
    const clock = {
      ...{ running: false, bpm: 0 },
      setMeter: () => {},
      setRange: () => {},
      start: vi.fn(async () => {}),
    };
    const start = runScript(
      `${cutScript(FILE, "async function start() {")} return start;`,
      {
        starts: 0,
        playable: () => true,
        wanted: () => true,
        audible: () => true,
        span: () => ({ from: 0, to: 4 }),
        perBar: () => 4,
        voice: { instrument: "guitar" },
        cancelAnimationFrame: () => {},
        $: (id: string) => (id === "tempo" ? tempo : {}),
        lab: {
          clock,
          sound: {
            isLoaded: () => false,
            load: async () => void (tempo.value = 64),
          },
        },
      },
    ) as () => Promise<void>;
    await start();
    expect(clock.start).toHaveBeenCalledOnce();
    expect(clock.bpm).toBe(64);
  });
});
