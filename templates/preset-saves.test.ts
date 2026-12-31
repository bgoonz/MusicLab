import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { cutScript, runScript } from "./cut-script";

/**
 * A routine or a settings link opens a tool with its own settings (lab.settings.preset). What the musician
 * saved themselves must still be there afterwards; only what a routine can't set, such as results, is saved
 * from the page. What each template saves is cut out of the file and run with stand-ins for the page.
 */
type Saved = Record<string, unknown>;

/** A field on the page, as the routine left it. */
const field = () => ({ value: "7", checked: false, disabled: false });

describe("Standard Metronome", () => {
  const code = cutScript(
    "standard-metronome.html",
    "const preferences = () =>",
  );
  const run = (preset: boolean, kept: Saved | null, custom: unknown) =>
    new Function(
      ...["lab", "kept", "custom"],
      ...["signature", "grouping", "subdivision", "pattern", "swing"],
      ...["sound", "countIn", "trainer", "stopAfter", "silent"],
      ...["plan", "accentFirst", "levels", "startBpm", "trainerNumbers"],
      `${code}; return preferences();`,
    )(
      { settings: { preset }, clock: { running: false, bpm: 200 } },
      kept,
      custom,
      ...Array.from({ length: 10 }, field),
      { signature: "3/4" },
      true,
      [3, 1, 1],
      200,
      () => ({}),
    ) as Saved;
  const mine = {
    bpm: 72,
    signature: "4/4",
    pattern: "custom",
    levels: [3, 0, 2, 0],
    custom: { signature: "4/4", levels: [3, 0, 2, 0] },
  };

  it("keeps the musician's tempo and own pattern on a routine", () => {
    expect(run(true, mine, null)).toEqual(mine);
  });
  it("saves a pattern the musician saves while on a routine", () => {
    const made = { signature: "3/4", levels: [3, 1, 1] };
    expect(run(true, mine, made)).toEqual({
      ...mine,
      custom: made,
      levels: made.levels,
    });
    const standard = { ...mine, pattern: "standard" };
    expect(run(true, standard, made)).toEqual({ ...standard, custom: made });
  });
  it("saves the page as usual otherwise", () => {
    expect(run(false, mine, mine.custom)).toMatchObject({
      bpm: 200,
      signature: "3/4",
      custom: mine.custom,
    });
  });
});

describe("Groove Pads", () => {
  const code = [
    "const hasPattern = () =>",
    "const saveNow = () =>",
    "const persist = () =>",
  ]
    .map((head) => cutScript("groove-pads.html", head))
    .join("\n");
  const run = (preset: boolean, kept: Saved | null, ownPattern: boolean) => {
    let saved: Saved | null = null;
    new Function(
      ...["lab", "kept", "ownPattern", "pattern", "barCount"],
      ...["$bars", "swing", "$dropout", "markDrums"],
      ...["setTimeout", "clearTimeout"],
      `let saveTimer; ${code}; persist();`,
    )(
      {
        settings: { preset },
        clock: { bpm: 140 },
        save: (value: Saved) => (saved = value),
      },
      kept,
      ownPattern,
      ["now 1", "now 2"],
      () => 2,
      { value: "2" },
      { value: "30" },
      { value: "2-2" },
      () => {},
      (save: () => void) => save(),
      () => {},
    );
    return saved;
  };
  const mine = {
    pattern: "mine",
    moreBars: [],
    bars: "1",
    swing: "0",
    bpm: 84,
    dropout: "off",
  };

  it("keeps the musician's pattern when a routine opens a groove", () => {
    expect(run(true, mine, false)).toEqual(mine);
  });
  it("saves changes to the musician's own pattern, not the routine's tempo", () => {
    expect(run(true, mine, true)).toEqual({
      ...mine,
      pattern: "now 1",
      moreBars: ["now 2"],
      bars: "2",
    });
  });
  it("saves the page as usual otherwise", () => {
    expect(run(false, mine, true)).toMatchObject({ bpm: 140, swing: "30" });
  });
});

describe("Chord Play-Along", () => {
  const code = cutScript("chord-play-along.html", "function persist() {");
  const run = (preset: boolean, kept: Saved | null) => {
    let saved: Saved = {};
    new Function(
      ...["lab", "kept", "$", "loopAt", "scaleKind", "shapeKind"],
      `${code}; persist();`,
    )(
      {
        settings: {
          preset,
          values: { progression: "", bpm: 90, barsPerChord: 1, keys: "off" },
        },
        clock: { bpm: 180 },
        save: (value: Saved) => (saved = value),
      },
      kept,
      field,
      { from: 1, to: 2 },
      () => "none",
      () => "none",
    );
    return saved;
  };
  const mine = { progression: "Dm7 G7 Cmaj7", bpm: 90, keys: "off" };

  it("keeps the musician's chords and tempo on a routine", () => {
    expect(run(true, mine)).toMatchObject(mine);
  });
  it("still saves what a routine can't set, like the volumes", () => {
    expect(run(true, mine)).toMatchObject({ drumVolume: 7, countIn: "7" });
  });
  it("saves the page as usual otherwise", () => {
    expect(run(false, mine)).toMatchObject({ progression: "7", bpm: 180 });
  });
});

describe("Sing-Back Ear Trainer", () => {
  const code = cutScript("sing-back.html", "const preferences = () =>");
  const bests = { interval: 6, melody: 4, note: 3 };
  const run = (preset: boolean, kept: Saved | null) =>
    new Function(
      ...["lab", "kept", "select", "$", "levels", "bests"],
      `${code}; return preferences();`,
    )(
      { settings: { preset } },
      kept,
      { mode: field(), range: field(), tolerance: field() },
      field,
      { interval: 1, melody: 1 },
      bests,
    ) as Saved;
  const mine = {
    mode: "melody",
    range: "bass",
    levels: { interval: 5, melody: 4 },
    bests: { interval: 5, melody: 4, note: 3 },
  };

  it("keeps the levels reached and the range, and adds a new best, on a routine", () => {
    expect(run(true, mine)).toMatchObject({ ...mine, bests });
  });
  it("saves the page as usual otherwise", () => {
    expect(run(false, mine)).toMatchObject({
      mode: "7",
      levels: { interval: 1, melody: 1 },
      bests,
    });
  });
});

describe("Loop a Passage", () => {
  const FILE = "video-loop-practice.html";
  const run = (
    after: string,
    head: string,
    preset: boolean,
    kept: Saved,
    values: Saved,
    scope: Saved,
  ) => {
    const save = vi.fn();
    runScript(`${cutScript(FILE, head, after)} ${head.slice(9, -1)}();`, {
      lab: { settings: { preset, values }, save },
      kept,
      $: field,
      ...scope,
    });
    return save.mock.calls[0]![0] as Saved;
  };

  const video = (preset: boolean, kept: Saved) =>
    run(
      "function videoMode(",
      "function saveNow(",
      preset,
      kept,
      {
        link: "",
        start: 0,
        end: 0,
        gap: 1,
        goal: 5,
        rate: "1",
        repsPerStep: 3,
      },
      {
        options: () => ({ start: 1, end: 2, loop: true, gap: 0 }),
        repsPerStep: () => 7,
        passages: ["old", "new"],
      },
    );
  const myVideo = {
    link: "https://youtu.be/M7lc1UVf-VE",
    start: 83,
    end: 100,
    gap: 1,
    goal: 20,
    rate: "0.75",
    repsPerStep: 3,
  };
  it("keeps the musician's video and passage on a routine, and saves a new saved passage", () => {
    expect(video(true, { ...myVideo, passages: ["old"] })).toMatchObject({
      ...myVideo,
      passages: ["old", "new"],
    });
  });
  it("saves the video page as usual otherwise", () => {
    expect(video(false, myVideo)).toMatchObject({
      link: "7",
      start: 1,
      end: 2,
    });
  });

  const recording = (preset: boolean, kept: Saved) =>
    run(
      "function recordingMode(",
      "function save(",
      preset,
      kept,
      {
        speed: 60,
        trainer: true,
        from: 0,
        to: 90,
        step: 5,
        gap: 0,
        focus: "bass",
        transpose: 2,
      },
      {
        files: { song: { notes: "E G A", looped: 4 } },
        current: null,
        startRate: 0.6,
        state: { gap: 0, focus: "bass", transpose: 2 },
      },
    );
  const mySpeed = {
    speed: 75,
    gap: 1,
    focus: "full",
    transpose: 0,
    to: 100,
    step: 5,
    trainer: false,
  };
  it("keeps the musician's speed and Transpose on a routine, and saves the notes on a recording", () => {
    expect(recording(true, { ...mySpeed, files: {} })).toEqual({
      ...mySpeed,
      files: { song: { notes: "E G A", looped: 4 } },
    });
  });
  it("saves the recording page as usual otherwise", () => {
    expect(recording(false, mySpeed)).toMatchObject({
      speed: 60,
      transpose: 2,
    });
  });
});

/** The ear, voice, tuner, chord and shape tools: [name, file, mode, function, how it saves, mine, page, still saved]. */
describe.each<[string, string, string, string, string, Saved, Saved, Saved]>([
  [
    "Ear Trainer, Intervals",
    "interval-ear.html",
    "function intervalsMode(",
    "const preferences = () =>",
    "lab.save(preferences())",
    { direction: "mixed", focus: "custom", sound: "flute" },
    { best: 9, custom: [3, 4] },
    { best: 9, custom: [3, 4], fixed: false },
  ],
  [
    "Ear Trainer, Chords",
    "interval-ear.html",
    "function chordsMode(",
    "function persist() {",
    "persist()",
    { enabled: ["7", "m7"], mode: "block", voicing: "open" },
    {
      best: 9,
      enabled: () => [{ symbol: "M" }, { symbol: "m" }],
      borrowed: new Set(),
    },
    { best: 9, auto: false },
  ],
  [
    "Ear Trainer, Scales",
    "interval-ear.html",
    "function scalesMode(",
    "function persist() {",
    "persist()",
    { enabled: ["dorian", "lydian"], drone: true },
    {
      best: 9,
      enabled: () => [{ scale: "major" }, { scale: "minor" }],
      borrowed: new Set(),
    },
    { best: 9, direction: "7" },
  ],
  [
    "Ear Trainer, Progressions",
    "interval-ear.html",
    "function progressionsMode(",
    "const persist = () =>",
    "persist()",
    { set: "gospel", slow: true },
    { best: 9 },
    { best: 9 },
  ],
  [
    "Tuner",
    "chromatic-tuner.html",
    "function tunerMode(",
    "function saved() {",
    "lab.save(saved())",
    {
      instrument: "guitar",
      reference: 442,
      tolerance: 5,
      hold: true,
      target: "A4",
      grace: 0.5,
    },
    { best: 9, holding: () => false },
    { best: 9 },
  ],
  [
    "Drone",
    "chromatic-tuner.html",
    "function droneMode(",
    "function persist() {",
    "persist()",
    {
      root: "D",
      octave: "2",
      add: "fifth",
      tuning: "equal",
      step: "off",
      names: "solfege",
    },
    {},
    { wave: "7", volume: "7" },
  ],
  [
    "Vocal Warm-Ups",
    "vocal-warm-ups.html",
    "",
    "function persist() {",
    "persist()",
    { exercise: "siren", mode: "together", bpm: 90, voice: "alto" },
    { own: { low: 50, high: 70 } },
    { low: 50, high: 70 },
  ],
  [
    "Chord-Change Minute",
    "chord-change-minute.html",
    "",
    "const preferences = () =>",
    "lab.save(preferences())",
    {
      chordA: "Am",
      chordB: "E",
      seconds: "30",
      instrument: "ukulele",
      click: true,
      bpm: 80,
    },
    { records: { "C ↔ G · 60 s · guitar": { best: 9 } } },
    { records: { "C ↔ G · 60 s · guitar": { best: 9 } } },
  ],
  [
    "Fretboard Shapes",
    "fretboard-shapes.html",
    "function shapesMode(",
    "function preferences() {",
    "lab.save(preferences())",
    {
      mode: "chords",
      instrument: "ukulele",
      maxFret: 12,
      chordSet: "custom",
      range: "two",
    },
    { custom: { chords: ["M", "7"] }, bests: { "chords-bass": 9 } },
    { custom: { chords: ["M", "7"] }, bests: { "chords-bass": 9 } },
  ],
  [
    "Fretboard Shapes, Find notes",
    "fretboard-shapes.html",
    "function finderMode(",
    "const saveNow = () =>",
    "saveNow()",
    { mode: "find", instrument: "bass", maxFret: 12, play: true },
    { best: 9, chosen: { guitar: [0] } },
    { best: 9, strings: { guitar: [0] }, weighted: false },
  ],
  [
    "Keyboard Shapes",
    "keyboard-shapes.html",
    "",
    "function preferences() {",
    `${cutScript("keyboard-shapes.html", "const options = () =>")} lab.save(preferences())`,
    {
      mode: "scales",
      direction: "build",
      scaleSet: "custom",
      range: "three",
      labels: "all",
    },
    {
      custom: { scales: ["major", "blues"] },
      bests: { "chords-name": 9 },
      unshown: null,
    },
    { custom: { scales: ["major", "blues"] }, bests: { "chords-name": 9 } },
  ],
  [
    "Key Signatures, Name the key",
    "key-signature-reader.html",
    "function readMode(",
    "const preferences = () =>",
    "lab.save(preferences())",
    { clef: "bass", kinds: "flats", modes: "both", most: 4, names: "german" },
    { best: 9, bests: {} },
    { best: 9 },
  ],
  [
    "Key Signatures, Write the signature",
    "key-signature-reader.html",
    "function writeMode(",
    "const persist = () =>",
    "persist()",
    { clef: "bass", kinds: "flats", modes: "both", most: "3" },
    { best: 9 },
    { best: 9 },
  ],
  [
    "Staff Reader, Notes",
    "note-reader.html",
    "function notesMode(",
    "const persist = () =>",
    "persist()",
    { clef: "alto", range: "ledger", accidentals: true },
    { best: 9, bests: {}, select: { clef: field(), range: field() } },
    { best: 9 },
  ],
  [
    "Staff Reader, Intervals",
    "note-reader.html",
    "function intervalsMode(",
    "const preferences = () =>",
    "lab.save(preferences())",
    { numbers: [2, 3], clef: "alto", compound: true, keysig: false },
    { best: 9, bests: {}, numbers: [5] },
    { best: 9, hearAfter: false },
  ],
  [
    "Staff Reader, Chords",
    "note-reader.html",
    "function chordsMode(",
    "const preferences = () =>",
    "lab.save(preferences())",
    { clef: "alto", types: "custom", figures: true, voicing: "spread" },
    { best: 9, bests: {}, custom: ["M", "7"], figured: () => false },
    { best: 9, custom: ["M", "7"] },
  ],
  [
    "Staff Reader, Scales",
    "note-reader.html",
    "function scalesMode(",
    "const preferences = () =>",
    "lab.save(preferences())",
    { clef: "alto", types: "custom", direction: "down", keysig: true },
    { best: 9, bests: {}, custom: ["major", "dorian"] },
    { best: 9, custom: ["major", "dorian"] },
  ],
  [
    "Staff Writer",
    "staff-writer.html",
    "",
    "const persist = () =>",
    "persist()",
    { mode: "chord", clef: "bass", names: "german" },
    {
      best: 9,
      bests: { "note-10": { right: 9 } },
      mode: "note",
      starting: false,
      tallies: {},
      OPTION_IDS: ["clef", "names"],
      valueOf: () => "7",
    },
    { best: 9, bests: { "note-10": { right: 9 } } },
  ],
  [
    "Tab Riff Trainer",
    "tab-riff-trainer.html",
    "",
    "function persist() {",
    "persist()",
    { riff: "gallop", bpm: 90, sound: true, loop: { from: 0, to: 1 } },
    {
      mine: [{ id: "a", tab: "0-3" }],
      bests: { gallop: 120 },
      loop: null,
      audible: () => false,
      clicks: () => false,
      // Marks a tab with when it was changed (templates/tab-riff-trainer.html).
      dated: (tab: unknown) => tab,
    },
    {
      mine: [{ id: "a", tab: "0-3" }],
      bests: { gallop: 120 },
      click: false,
    },
  ],
  [
    "Play It as Written, Wait for me",
    "sight-reading-listen.html",
    "function waitMode(",
    "const preferences = () =>",
    "lab.save(preferences())",
    { passage: "minuet", hand: "left", accompany: true, bpm: 72 },
    {
      bests: { "c:right:wait": 90 },
      select: { passage: field(), hand: field() },
      checks: { accompany: field(), midiSound: field() },
    },
    { bests: { "c:right:wait": 90 }, midiSound: false },
  ],
])("%s", (_, file, after, head, save, mine, page, still) => {
  const run = (preset: boolean, kept: Saved | null) => {
    const saved = vi.fn(() => Promise.resolve());
    runScript(`${cutScript(file, head, after)} ${save};`, {
      lab: {
        settings: { preset, values: mine },
        clock: { bpm: 100 },
        save: saved,
      },
      kept,
      $: field,
      saveTimer: 0,
      setTimeout: (later: () => void) => later(),
      clearTimeout: () => {},
      ...page,
    });
    return (saved.mock.calls as unknown as [[Saved]])[0][0];
  };
  it("keeps the musician's settings on a routine, and saves what it can't set", () => {
    expect(run(true, { ...mine, best: 1 })).toMatchObject({
      ...mine,
      ...still,
    });
  });
  it("saves none of a routine's settings for someone who had none", () => {
    for (const key of Object.keys(mine))
      expect(run(true, null)).not.toHaveProperty(key);
  });
  it("saves the page as usual otherwise", () => {
    const value = run(false, mine);
    for (const [key, own] of Object.entries(mine)) {
      expect(value, key).toHaveProperty(key);
      expect(value[key], key).not.toEqual(own);
    }
    expect(value).toMatchObject(still);
  });
});

it("Play It as Written, Tunes saves nothing on a routine, which sets everything it saves", () => {
  const saves = (preset: boolean) => {
    const save = vi.fn();
    runScript(
      `${cutScript("sight-reading-listen.html", "const save = () =>", "function tunesMode(")} save();`,
      { lab: { settings: { preset }, save }, preferences: () => ({}) },
    );
    return save.mock.calls.length;
  };
  expect([saves(true), saves(false)]).toEqual([0, 1]);
});

describe("Score Player", () => {
  const run = (preset: object | null) => {
    const save = vi.fn(() => Promise.resolve());
    const mine = { rate: 0.6, loop: true, from: 3, to: 4, ramp: 0, rampTo: 1 };
    runScript(
      `${cutScript("score-player.html", "const practice = () =>")}
      ${cutScript("score-player.html", "function persist() {")} persist();`,
      {
        lab: { save },
        preset,
        ownPractice: { ...mine, silent: ["old"] },
        rate: 1,
        loop: { from: 1, to: 8 },
        speedTrainer: () => ({ ramp: 0.05, rampTo: 1 }),
        silent: ["new"],
        sheet: { isolated: null },
        open: { sample: "ode" },
        saved: { samples: {}, settings: { keyboard: true } },
        $: field,
      },
    );
    const saved = (save.mock.calls as unknown as [[any]])[0][0];
    return { mine, ode: saved.samples.ode, settings: saved.settings };
  };
  it("keeps a score's own speed and loop on a routine, and saves its silent parts", () => {
    const { mine, ode, settings } = run({ speed: "100" });
    expect(ode).toMatchObject({ ...mine, silent: ["new"] });
    expect(settings.keyboard).toBe(true);
  });
  it("saves the page as usual otherwise", () => {
    const { ode, settings } = run(null);
    expect(ode).toMatchObject({ rate: 1, from: 1, to: 8, ramp: 0.05 });
    expect(settings.keyboard).toBe(false);
  });
});

it("Theory Calculator saves nothing on a routine, which sets everything it saves", () => {
  const saves = (preset: boolean) => {
    const save = vi.fn();
    runScript(
      `${cutScript("theory-calculator.html", "function save() {")} save();`,
      {
        lab: { settings: { preset }, save },
        starting: false,
        picked: [],
        CONTROLS: ["ch-root"],
        $: field,
      },
    );
    return save.mock.calls.length;
  };
  expect([saves(true), saves(false)]).toEqual([0, 1]);
});

/** The rhythm tools: [name, file, mode, function, how it saves, mine, page, still saved (null: nothing is)]. */
describe.each<
  [string, string, string, string, string, Saved, Saved, Saved | null]
>([
  [
    "Random Chord Progression",
    "practice-randomizer.html",
    "",
    "function persist() {",
    "persist()",
    { key: "G", bpm: 80, passage: 7, locks: [true], current: { id: "mine" } },
    { options: { key: "C", bpm: 100 }, passage: 1, locks: [], current: {} },
    null,
  ],
  [
    "Timing Trainer, Silent bars",
    "gap-click-ramp.html",
    "function gapsMode(",
    "const preferences = () =>",
    "lab.save(preferences())",
    { bpm: 84, on: 4, off: 1, clickSound: "rim", levels: [2, 0, 1, 1] },
    { best: 9, on: { value: 2 }, off: { value: 2 }, beats: { levels: [2] } },
    { best: 9 },
  ],
  [
    "Timing Trainer, Offbeats",
    "gap-click-ramp.html",
    "function offbeatsMode(",
    'settings.addEventListener("change"',
    "",
    { bpm: 84, bars: 4 },
    { config: { bpm: 70, bars: 2 } },
    null,
  ],
  [
    "Timing Trainer, Tempo switch",
    "gap-click-ramp.html",
    "function switchMode(",
    'settings.addEventListener("change"',
    "",
    { target: 84, bars: 4 },
    { config: { target: 62, bars: 2 } },
    null,
  ],
  [
    "Polyrhythm Trainer",
    "polyrhythm-trainer.html",
    "",
    "const preferences = () =>",
    "lab.save(preferences())",
    { ratio: "4:3", bpm: 84, play: "both", listenFirst: true },
    {
      best: { "3:2": { score: 90, bpm: 60 } },
      ...{ tempo: field(), ratioSelect: field(), playSelect: field() },
      listenFirst: field(),
    },
    { best: { "3:2": { score: 90, bpm: 60 } } },
  ],
  [
    "Rhythm Reading",
    "rhythm-reading.html",
    "",
    "function persist() {",
    "persist()",
    { level: "3", bpm: 84, mode: "one-take", passage: 12 },
    { best: 9, passageNumber: 1 },
    { best: 9, bestIs: "lowest" },
  ],
  [
    "Looper",
    "looper.html",
    "",
    "const preferences = () =>",
    "lab.save(preferences())",
    { bpm: 84, bars: "4", passes: "2", click: false, headphones: true },
    {
      best: 9,
      options: () => ({ bpm: 70, beats: 4, passes: 1 }),
      values: { mode: "click", length: "2", click: true, headphones: null },
    },
    { best: 9 },
  ],
  [
    "Trade Fours",
    "trade-fours.html",
    "",
    "function persist() {",
    `${cutScript("trade-fours.html", "const options =")} persist()`,
    { mode: "notes", bars: "4", level: "3", bpm: 84 },
    { tempo: field(), early: null },
    null,
  ],
])("%s", (_, file, after, head, save, mine, page, still) => {
  const run = (preset: boolean, kept: Saved | null) => {
    const saved = vi.fn();
    runScript(`${cutScript(file, head, after)} ${save}`, {
      lab: { settings: { preset }, clock: { bpm: 100 }, save: saved },
      kept,
      $: field,
      apply: () => {},
      settings: { addEventListener: (_: string, then: () => void) => then() },
      ...page,
    });
    return saved.mock.calls[0]?.[0] as Saved | undefined;
  };
  it("keeps the musician's settings on a routine, and saves only what it can't set", () => {
    expect(run(true, { ...mine, best: 1 })).toEqual(
      still ? { ...mine, ...still } : undefined,
    );
    expect(run(true, null)).toEqual(still ?? undefined);
  });
  it("saves the page as usual otherwise", () => {
    const value = run(false, mine)!;
    for (const [key, own] of Object.entries(mine)) {
      expect(value, key).toHaveProperty(key);
      expect(value[key], key).not.toEqual(own);
    }
  });
});

it("Timing Trainer keeps the drill the musician last chose on a routine", () => {
  const chosen = (preset: boolean) => {
    const store = { drill: "gaps" };
    runScript(
      `${cutScript("gap-click-ramp.html", "const choose = (name) =>")} choose("switch");`,
      {
        // Already here: what waits for it goes on at once.
        loaded: { then: (go: () => void) => go() },
        store,
        MODES: { switch: true },
        stage: { dataset: {} },
        realLab: { settings: { preset } },
      },
    );
    return store.drill;
  };
  expect([chosen(true), chosen(false)]).toEqual(["gaps", "switch"]);
});

it.each([
  ["chromatic-tuner.html", "tool"],
  ["fretboard-shapes.html", "tool"],
  ["gap-click-ramp.html", "drill"],
  ["interval-ear.html", "hear"],
  ["key-signature-reader.html", "task"],
  ["note-reader.html", "read"],
  ["sight-reading-listen.html", "play"],
  ["video-loop-practice.html", "source"],
])(
  "%s: a mode pressed before the saved data is here waits for it",
  (file, key) => {
    const store: Record<string, unknown> = {};
    const waiting: (() => void)[] = [];
    const writeStore = vi.fn();
    const name =
      file.startsWith("key") || file.startsWith("note") ? "read" : "name";
    runScript(
      `${cutScript(file, `const choose = (${name}) =>`)} choose("other");`,
      {
        loaded: { then: (go: () => void) => waiting.push(go) },
        store,
        writeStore,
        start: () => {},
        MODES: { other: true },
        stage: { dataset: {} },
        realLab: { settings: { preset: false } },
      },
    );
    expect(writeStore).not.toHaveBeenCalled();
    for (const go of waiting) go();
    expect(store[key]).toBe("other");
    expect(writeStore).toHaveBeenCalledOnce();
  },
);

/**
 * Any tool, those to come too: where it saves (just before, in what is saved, or in the function that makes
 * it), it has to ask whether a routine set the page. This finds a tool that never asks; that it then keeps the
 * right things is for a test of its own, above.
 */
describe("Every tool with settings asks about a routine where it saves", () => {
  /** From the first bracket at or after `from` to the one that closes it. */
  const brackets = (source: string, from: number) => {
    let depth = 0;
    for (let i = from; i < source.length; i++)
      if ("([{".includes(source[i]!)) depth++;
      else if (")]}".includes(source[i]!) && --depth === 0)
        return source.slice(from, i + 1);
    return source.slice(from);
  };
  /** The lines that save without asking. */
  function unasked(source: string) {
    const lines: number[] = [];
    for (const { index } of source.matchAll(/\blab\.save\(/g)) {
      const saved = brackets(source, index + "lab.save".length);
      const above = source.slice(0, index).split("\n");
      // `lab.save(preferences())`: the function's own text, the nearest one above in a tool of several modes.
      const name = /^\(\s*(\w+)\(\)/.exec(saved)?.[1];
      const made = [
        ...source.matchAll(
          new RegExp(`function ${name}\\(\\) |const ${name} = \\(\\) =>`, "g"),
        ),
      ].map((match) => match.index + match[0].length);
      const at = made.filter((from) => from < index).at(-1) ?? made[0];
      const maker = name && at !== undefined ? brackets(source, at) : "";
      const near = [above.slice(-7).join("\n"), saved, maker];
      // The maker's own condition can come before its first bracket: `lab.settings.preset ? {…} : {…}`.
      if (at !== undefined && name) near.push(source.slice(at, at + 80));
      if (!near.some((text) => text.includes("settings.preset")))
        lines.push(above.length);
    }
    return lines;
  }

  // Tools that save another way, each for its reason; and those still to be put right.
  const OTHER_WAYS: Record<string, string> = {
    "score-player.html": "changes what it loaded piece by piece",
    "song-studio.html":
      "keeps each song's own fixes; its one setting guards itself",
  };
  const files = readdirSync(new URL(".", import.meta.url)).filter(
    (file) => file.endsWith(".html") && !(file in OTHER_WAYS),
  );
  it.each(files)("%s", (file) => {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    if (source.includes('"settings"')) expect(unasked(source)).toEqual([]);
  });

  it("finds a tool that never asks", () => {
    const page = (body: string) => `function persist() {\n${body}\n}`;
    expect(unasked(page("lab.save({ bpm });"))).toEqual([2]);
    expect(unasked("const all = () => ({ bpm });\nlab.save(all());")).toEqual([
      2,
    ]);
    expect(
      unasked(page("if (lab.settings.preset) return;\nlab.save({ bpm });")),
    ).toEqual([]);
    expect(
      unasked(
        "const all = () => lab.settings.preset ? kept : { bpm };\n".concat(
          "\n".repeat(9),
          "lab.save(all());",
        ),
      ),
    ).toEqual([]);
  });
});
