import { describe, expect, it } from "vitest";
import { cutScript } from "./cut-script";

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
  const code = cutScript("groove-pads.html", "const persist = () =>");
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
