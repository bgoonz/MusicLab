import { describe, expect, it, vi } from "vitest";
import {
  parseTab,
  writeTab,
  type TabNote,
} from "../packages/sdk/src/ui/elements/notation/tab-model";
import { positionAt, resolveRange } from "../packages/sdk/src/timing/position";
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
  const tabOf = (passage: object): { tab: string; tuning: string } =>
    runScript(
      `${cutScript(FILE, "function forBass(")} ${cutScript(FILE, "function tabOf(")} return tabOf(passage);`,
      {
        passage,
        lab: { theory: { noteName: (midi: number) => `n${midi}` } },
      },
    );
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
  /** A part's notes, one to a bar's quarter, as the tool puts them on a neck. */
  const line = (pitches: number[], part: object = {}) => {
    const { tab, tuning } = tabOf({
      measures: [{ start: 0, length: pitches.length }],
      notes: pitches.map((pitch, i) => ({ ...note(i, 1, pitch), measure: 0 })),
      ...part,
    });
    return { tuning, notes: tab.match(/(?<=n)\d+/g)!.map(Number) };
  };
  it("puts a bass part that goes above C3 on a bass, as written", () => {
    const pitches = [28, 40, 43, 48, 45, 40, 33, 28]; // E1 up to C3
    expect(line(pitches)).toEqual({ tuning: "bass", notes: pitches });
    const high = [40, 43, 48, 55]; // no low string in it, but it says what it is
    expect(line(high, { part: "Electric Bass" }).tuning).toBe("bass");
    expect(line([38, 45, 55], { clef: "bass" }).tuning).toBe("bass");
  });
  it("keeps a guitar tuned down, or with seven strings, a guitar", () => {
    expect(line([38, 45, 50, 57]).tuning).toBe("guitar");
    expect(line([35, 47, 52, 59]).tuning).toBe("guitar");
    const low = { part: "Rhythm guitar" };
    expect(line([38, 41, 43], low).tuning).toBe("guitar");
    expect(line([28, 40, 48], { part: "Bass guitar" }).tuning).toBe("bass");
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
        "async function play(",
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
      `${cutScript(FILE, "async function start() {")} ${cutScript(FILE, "async function play(")} return start;`,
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

describe("Tab & Riff Trainer: a loop that isn't whole quarter notes", () => {
  /** Starts a loop of `span` in a riff with these bars; its clicks (from the loop's start) and a pass's length. */
  function loop(
    span: { from: number; to: number },
    { bar = 4, starts = [0, 4, 8], pickup = null as number | null } = {},
  ) {
    let meter = { beats: 4, unit: 4 };
    let range: any;
    let beat = (_: object) => {};
    let started: any;
    const clicks: { at: number; accent: boolean }[] = [];
    const status = { textContent: "" };
    const scope: Record<string, any> = {
      ...{ playable: () => true, audible: () => false, clicks: () => true },
      ...{ span: () => span, perBar: () => bar, barStarts: starts },
      ...{ pickup: () => pickup, stopped: () => {} },
      ...{ requestAnimationFrame: () => 0, cancelAnimationFrame: () => {} },
      $: (id: string) =>
        id === "status" ? status : { value: id === "riff" ? "score" : 80 },
      lab: {
        clock: {
          running: false,
          setMeter: (beats: number, unit: number) => (meter = { beats, unit }),
          setRange: (options: any) =>
            (range = resolveRange(options, 192, meter)),
          start: async (options: object) => void (started = options),
          onBeat: (then: typeof beat) => (beat = then),
        },
        sound: {
          click: (at: number, { accent }: { accent: boolean }) =>
            clicks.push({ at, accent }),
        },
      },
    };
    const names = ["let counting =", "const clockBar ="];
    const start = runScript(
      [...names, "function countRange() {", "let starts = 0"]
        .concat("async function start() {", "async function play(")
        .concat("function clickAt(", "lab.clock.onBeat(\n    ({ time, bar")
        .map((head) => cutScript(FILE, head))
        .join("\n") + " return start;",
      scope,
    ) as () => Promise<void>;
    return start().then(() => {
      if (!range) return { said: status.textContent };
      const step = (192 * 4) / meter.unit;
      const lead = meter.beats * step;
      for (let tick = 0; tick < lead + 2 * range.length; tick += step)
        beat({
          ...positionAt(tick, { ppq: 192, meter, countInBars: 1, range }),
          time: (tick - lead) / 192,
        });
      return {
        said: status.textContent,
        length: range.length / 192,
        started,
        clicks: clicks.map(({ at, accent }) => (accent ? `>${at}` : `${at}`)),
      };
    });
  }

  it("plays one bar of 9/8, the click starting again at the bar line", async () => {
    const nine = { bar: 4.5, starts: [0, 4.5, 9] };
    const { length, clicks, started } = await loop({ from: 4.5, to: 9 }, nine);
    expect(length).toBe(4.5);
    expect(started).toEqual({ countIn: 1, click: { volume: 0 } });
    expect(clicks!.filter((at) => /-/.test(at))).toEqual([
      ">-9",
      ..."8765432".split("").map((n) => `-${n}`),
      "-1",
    ]);
    expect(clicks!.filter((at) => !/-/.test(at))).toEqual([
      ">0",
      "1",
      "2",
      "3",
      "4",
      ">4.5",
      "5.5",
      "6.5",
      "7.5",
      "8.5",
    ]);
  });
  it("counts an eighth-note pickup in so that it falls between two clicks", async () => {
    const { length, clicks } = await loop(
      { from: 0, to: 4.5 },
      { starts: [0, 0.5, 4.5], pickup: 0.5 },
    );
    expect(length).toBe(4.5);
    expect(clicks!.slice(0, 8)).toEqual([
      ">-3.5",
      "-2.5",
      "-1.5",
      "-0.5",
      ">0.5",
      "1.5",
      "2.5",
      "3.5",
    ]);
  });
  it("starts a bar that begins mid-beat, and one shorter than a 16th", async () => {
    const mid = await loop(
      { from: 0.5, to: 4.5 },
      { starts: [0, 0.5, 4.5], pickup: 0.5 },
    );
    expect(mid).toMatchObject({ said: "", length: 4 });
    expect(mid.clicks!.slice(4, 9)).toEqual([">0", "1", "2", "3", ">4"]);
    const third = { starts: [0, 0.333, 4.333], pickup: 1 / 3 };
    const triplet = await loop({ from: 0, to: 4.333 }, third);
    expect(triplet).toMatchObject({ said: "", length: 4.25 });
    expect(triplet.clicks!.length).toBeGreaterThan(8);
  });
  it("leaves a loop of whole quarter notes to the clock", async () => {
    expect((await loop({ from: 4, to: 8 })).started).toEqual({ countIn: 1 });
  });
});

it("Tab & Riff Trainer: a start that fails puts Start back and says why", async () => {
  let pressed = true;
  const status = { textContent: "" };
  const start = runScript(
    `${cutScript(FILE, "let starts = 0")} ${cutScript(FILE, "async function start() {")} return start;`,
    {
      playable: () => true,
      showStart: () => (pressed = true),
      stopped: () => (pressed = false),
      play: async () => {
        throw new Error("The sound couldn't start.");
      },
      $: () => status,
      lab: { clock: { running: false } },
    },
  );
  await start();
  expect(pressed).toBe(false);
  expect(status.textContent).toBe("The sound couldn't start.");
});

it("Tab & Riff Trainer: a tab changed while it plays, or loads its sound, stops", () => {
  for (const running of [true, false]) {
    const stop = vi.fn();
    const stopped = vi.fn();
    const scope: Record<string, any> = {
      ...{ stopped, wanted: () => !running, perBar: () => 4 },
      ...{ undone: [{ tab: "a" }], own: () => ({}) },
      lab: { clock: { running, stop } },
    };
    const heads = ["function hush() {", "function write(", "function undo() {"];
    const { write, undo } = runScript(
      `${heads.map((head) => cutScript(FILE, head)).join("\n")} return { write, undo };`,
      scope,
    );
    write([]);
    expect(stop).toHaveBeenCalledTimes(1);
    undo();
    expect(stop).toHaveBeenCalledTimes(2);
    expect(stopped).toHaveBeenCalledTimes(running ? 0 : 2);
  }
});

it("Tab & Riff Trainer: the bars looped last come back only in the same score passage", async () => {
  const opened = async (title: string) => {
    const loop = { from: 1, to: 2 };
    const saved = { counted: true, riff: "score", scoreKey: "Jig|8", loop };
    const scope: Record<string, any> = {
      ...{ loop: null, passage: { title, measures: { length: 8 } } },
      ...{ RIFFS: { score: {} }, songTempo: () => 0, showIdle: vi.fn() },
      $: () => ({ value: "score", setAttribute: () => {} }),
      tab: { bars: 8 },
      lab: {
        settings: { preset: false, values: {} },
        load: async () => saved,
      },
    };
    runScript(cutScript(FILE, "lab.load().then("), scope);
    await vi.waitFor(() => expect(scope.showIdle).toHaveBeenCalled());
    return scope.loop;
  };
  expect(await opened("Jig")).toEqual({ from: 1, to: 2 });
  expect(await opened("Reel")).toBeNull();
});

it("Tab & Riff Trainer: a loop counts at the tempo it was played, not the next one's", () => {
  let beat = (_: object) => {};
  const scope: Record<string, any> = {
    ...{ pendingBpm: null, writtenBpm: 60, climb: null, loops: 0 },
    ...{ sessionBest: 0, passes: [], notes: [], shown: [], bests: {} },
    $: () => ({ value: "" }),
    span: () => ({ from: 0, to: 4 }),
    riffKey: () => "gallop",
    best: () => scope.bests.gallop ?? 0,
    lab: {
      clock: {
        onBeat: (then: typeof beat) => (beat = then),
        setBpm: () => {},
        speed: 1,
      },
    },
  };
  runScript(cutScript(FILE, "lab.clock.onBeat("), scope);
  const loop = (pass: number, bpm: number) =>
    beat({ ...{ time: 0, beat: 0, passStart: true, ui: () => {} }, pass, bpm });
  loop(0, 60);
  scope.pendingBpm = 200;
  loop(1, 60);
  expect([scope.loops, scope.sessionBest, scope.bests.gallop]).toEqual([
    1, 60, 60,
  ]);
  loop(2, 200);
  expect(scope.bests.gallop).toBe(200);
});

it("Tab & Riff Trainer: what is kept, and what Stop goes back to, is the tempo chosen, not the one climbed to", () => {
  const tempo = { value: 90 };
  const scope: Record<string, any> = {
    ...{ pendingBpm: null, climb: { bpm: 60, pass: 0 } },
    $: () => tempo,
    cancelAnimationFrame: () => {},
  };
  const { ownTempo, stopped } = runScript(
    `${cutScript(FILE, "const ownTempo =")} ${cutScript(FILE, "function stopped(")} return { ownTempo, stopped };`,
    scope,
  ) as { ownTempo: () => number; stopped: () => void };
  expect(ownTempo()).toBe(60);
  stopped();
  expect(tempo.value).toBe(60);
  // Nothing climbing: it stays as it is.
  tempo.value = 75;
  stopped();
  expect(tempo.value).toBe(75);
});

it("Tab & Riff Trainer: a deleted tab comes back in its place", () => {
  const mine = ["a", "b", "c"].map((id) => ({ id, name: id, tab: "0-3" }));
  const press: Record<string, () => void> = {};
  const button = (id: string) => ({
    addEventListener: (_: string, then: () => void) => (press[id] = then),
  });
  const scope: Record<string, any> = {
    mine,
    own: () => mine[0],
    deleteTab: button("delete"),
    $: button,
    setTimeout: () => 1,
    clearTimeout: () => {},
  };
  runScript(
    `${cutScript(FILE, "let deletedAt =")} ${cutScript(FILE, 'deleteTab.addEventListener("click"')} ${cutScript(FILE, '$("undo-delete").addEventListener("click"')}`,
    scope,
  );
  press.delete!();
  expect(scope.mine).toHaveLength(2);
  press["undo-delete"]!();
  expect(scope.mine).toEqual(mine);
});

describe("Tab & Riff Trainer: no room for more tabs", () => {
  const texts = ["const ROOM =", "const NO_ROOM ="]
    .map((head) => cutScript(FILE, head))
    .join("\n");
  const add = (size: number) => {
    const status = { textContent: "" };
    const scope: Record<string, any> = {
      mine: [{ id: "a", name: "My tab 1", tab: "0-3 ".repeat(size / 4) }],
      undone: [],
      $: () => status,
    };
    const added = runScript(
      `${texts} ${cutScript(FILE, "const sizeOf =")} ${cutScript(FILE, "function addTab(")} return addTab({ tab: "", tuning: "guitar" });`,
      scope,
    );
    return { added, tabs: scope.mine.length, said: status.textContent };
  };
  it("says so instead of adding one", () => {
    expect(add(1000)).toEqual({ added: true, tabs: 2, said: "" });
    expect(add(95_000)).toEqual({
      added: false,
      tabs: 1,
      said: "There's no room for more tabs. Delete one you no longer need.",
    });
  });
  it("says when a tab has grown too big to save", async () => {
    const status = { textContent: "" };
    runScript(
      `${texts} ${cutScript(FILE, "function persist() {")} persist();`,
      {
        mine: [],
        $: () => status,
        lab: {
          settings: { preset: false },
          save: () => Promise.reject(new RangeError("too big")),
        },
      },
    );
    await vi.waitFor(() =>
      expect(status.textContent).toMatch(/^This isn't saved\. There's no room/),
    );
  });
});
