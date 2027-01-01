import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { cutScript, runScript, standIn } from "./cut-script";
import { parseToolFile } from "../packages/protocol/src/index";
import { parseAbc } from "../packages/sdk/src/reading/abc";
import {
  barQuarters,
  melodyPassage,
} from "../packages/sdk/src/reading/passage";
import { speller } from "../packages/sdk/src/song/chart/chart-music";
import { Key, Note } from "tonal";

// The built-in tunes of Play It as Written: each must read as whole bars of its meter (a pickup and the
// last bar may be short and together make one bar), with a credit, so the score draws and scores right.
const source = readFileSync(
  new URL("./sight-reading-listen.html", import.meta.url),
  "utf8",
);
// One tune to a line, or (in the merged file, since 11 December 2026) each field on its own line.
const tunes = [
  ...source.matchAll(
    /\{\s*id: "([a-z-]+)",\s*level: "(\w+)",\s*by: "([^"]+)",\s*abc: "((?:[^"\\]|\\.)*)",?\s*\}/g,
  ),
].map(([, id, level, by, abc]) => ({
  id: id!,
  level: level!,
  by: by!,
  abc: JSON.parse(`"${abc}"`) as string,
}));

describe("Play It as Written tunes", () => {
  it("has twenty, each listed in the manifest's tune setting", () => {
    expect(tunes).toHaveLength(20);
    const setting = parseToolFile(source).manifest.settings!.find(
      (s) => s.key === "tune",
    )!;
    const listed = (setting as { options: { value: string }[] }).options.map(
      (o) => o.value,
    );
    expect(listed).toEqual(tunes.map((tune) => tune.id));
  });

  for (const tune of tunes)
    it(`${tune.id} reads as whole bars`, () => {
      const melody = parseAbc(tune.abc);
      expect(melody.dropped).toEqual([]);
      const passage = melodyPassage(melody);
      const bar = barQuarters(passage.meter);
      const lengths = passage.measures.map((m) => m.length);
      for (const length of lengths.slice(1, -1))
        expect(length).toBeCloseTo(bar);
      const ends =
        lengths.length > 1 ? lengths[0]! + lengths.at(-1)! : lengths[0]!;
      if (lengths[0]! < bar - 1e-6) expect(ends).toBeCloseTo(bar);
      else expect(lengths.at(-1)!).toBeCloseTo(bar);
      // Every note fits in its measure's range and the ABC for the score has one bar per measure.
      expect(passage.toAbc().split("|").length - 1).toBeGreaterThanOrEqual(
        passage.bars,
      );
      expect(passage.notes.length).toBeGreaterThan(10);
      const clef = /clef=(\w+)/.exec(tune.abc)?.[1] ?? "treble";
      expect(passage.clef).toBe(clef);
    });
});

// A routine or link can give Tunes a speed or pass mark between the page's choices (the manifest allows
// any multiple of 5): the nearest choice is taken, not an empty one (speed 0, pass mark 0).
const optionBlock =
  /\/\* option-math:start \*\/([\s\S]*?)\/\* option-math:end \*\//.exec(
    source,
  )?.[1];
describe("Play It as Written: settings between the choices", () => {
  it("takes the nearest choice", () => {
    expect(optionBlock).toBeDefined();
    const nearestOption = new Function(
      `${optionBlock}; return nearestOption;`,
    )() as (values: string[], wanted: unknown) => string;
    const speeds = ["50", "70", "85", "100", "120"];
    expect(nearestOption(speeds, 75)).toBe("70");
    expect(nearestOption(speeds, "40")).toBe("50");
    expect(nearestOption(speeds, 150)).toBe("120");
    expect(nearestOption(["70", "80", "85", "90", "100"], 95)).toBe("90");
    // Not a number: the first choice, which is the default for the page's other lists.
    expect(nearestOption(["beat", "free"], "sometimes")).toBe("beat");
    expect(nearestOption(speeds, undefined)).toBe("50");
  });
});

// Why a note failed, said in the feedback: another octave, a half step off, or the right note out of time.
const slipBlock =
  /\/\* slip-math:start \*\/([\s\S]*?)\/\* slip-math:end \*\//.exec(
    source,
  )?.[1];
describe("Play It as Written: why a note failed", () => {
  const slipReason = new Function(`${slipBlock}; return slipReason;`)() as (
    verdict: string,
    heard: number,
    written: number,
  ) => string;
  it("names the octave, the half step and the timing", () => {
    expect(slipBlock).toBeDefined();
    expect(slipReason("octave", 48.1, 60)).toBe("right note, an octave low");
    expect(slipReason("octave", 84, 60)).toBe("right note, 2 octaves high");
    expect(slipReason("wrong", 64.2, 65)).toBe(
      "a half step flat: check the key signature",
    );
    expect(slipReason("wrong", 66, 65)).toBe(
      "a half step sharp: check the key signature",
    );
    expect(slipReason("late", 65, 65)).toBe("right note, played late");
    // A note further off has no reason to give beyond what was played.
    expect(slipReason("wrong", 67, 65)).toBe("");
  });
  it("names the setting when nearly every note is the same octave away", () => {
    const octaveHint = new Function(`${slipBlock}; return octaveHint;`)() as (
      results: object[],
      pitchOf: () => number,
    ) => string;
    const take = (...heard: (number | null)[]) =>
      octaveHint(
        heard.map((pitch) => ({
          verdict: pitch === null ? "missed" : pitch % 12 ? "wrong" : "octave",
          heard: pitch === null ? null : { pitch },
        })),
        () => 60,
      );
    expect(take(48, 48, 48, 48, null)).toContain("an octave low");
    expect(take(48, 48, 48, 48, null)).toContain("Any octave counts");
    expect(take(84, 84)).toContain("2 octaves high");
    expect(take(48, 48, 48, 50, null)).toBe("");
    expect(take(48, 48, 72, 72)).toBe("");
    expect(take(null)).toBe("");
  });
});

describe("Play It as Written: first run", () => {
  const settings = parseToolFile(source).manifest.settings!;
  it("starts Wait for me at 70 BPM, built-in passages at 70 or less", () => {
    expect(settings.find((s) => s.key === "bpm")!.default).toBe(70);
    expect(source).toMatch(
      /<lab-tempo\s+clock\s+min="40"\s+max="160"\s+value="70"/,
    );
    const passages = [...source.matchAll(/\n\s+bpm: (\d+),\n\s+right:/g)].map(
      (m) => Number(m[1]),
    );
    expect(passages).toEqual([66, 70, 60]);
    expect(source).toMatch(/\n {4}bpm: 70,\n {4}accompany: true,/);
  });
  it("reads concert pitch unless a B♭, E♭ or F instrument is chosen", () => {
    const reads = settings.find((s) => s.key === "reads") as {
      default: string;
      options: { value: string }[];
    };
    expect(reads.default).toBe("C");
    const values = ["C", "Bb", "Bb-tenor", "Eb", "Eb-baritone", "F"];
    expect(reads.options.map((o) => o.value)).toEqual(values);
    // The menu has the same choices as the setting.
    const menu = /<select id="reads">([\s\S]*?)<\/select>/.exec(source)![1]!;
    expect([...menu.matchAll(/value="([^"]+)"/g)].map((m) => m[1])).toEqual(
      values,
    );
    expect(source).toMatch(/\n {4}reads: "C",\n/);
  });
});

// Adaptive practice: after a take with the beat the weakest bars loop slower, speed up after clean
// repeats and hand back to the whole piece (plan rank 2, 19 December 2026).
const drillBlock =
  /\/\* drill-math:start \*\/([\s\S]*?)\/\* drill-math:end \*\//.exec(
    source,
  )?.[1];
type Bars = { from: number; to: number };
type Drill = Bars & {
  target: number;
  speed: number;
  clean: number;
  misses: number;
  takes: number;
};
describe("Play It as Written: looping the weakest bars", () => {
  const { weakestBars, drillStart, drillNext } = new Function(
    `${drillBlock}; return { weakestBars, drillStart, drillNext };`,
  )() as {
    weakestBars: (
      results: { index: number; verdict: string }[],
      measureOf: (index: number) => number,
      first: number,
      last: number,
    ) => Bars | null;
    drillStart: (bars: Bars, target: number) => Drill;
    drillNext: (drill: Drill, clean: boolean) => { drill: Drill; step: string };
  };
  // Eight bars of four notes: note i is in bar floor(i / 4).
  const take = (slips: Record<number, string>) =>
    Array.from({ length: 32 }, (_, index) => ({
      index,
      verdict: slips[index] ?? "right",
    }));
  const bar = (index: number) => Math.floor(index / 4);

  it("finds the bar with the most trouble, with its worse neighbour", () => {
    expect(drillBlock).toBeDefined();
    expect(weakestBars(take({}), bar, 0, 7)).toBeNull();
    expect(weakestBars(take({ 9: "wrong" }), bar, 0, 7)).toEqual({
      from: 2,
      to: 2,
    });
    // Bar 3 is worst (two misses); bar 2 (a late note) beats bar 4 (nothing).
    expect(
      weakestBars(take({ 9: "late", 12: "missed", 13: "missed" }), bar, 0, 7),
    ).toEqual({ from: 2, to: 3 });
    // A tie between neighbours takes the bar after.
    expect(
      weakestBars(take({ 8: "octave", 12: "wrong", 16: "early" }), bar, 0, 7),
    ).toEqual({ from: 3, to: 4 });
    // Only the bars that were played: a slip outside them doesn't count.
    expect(
      weakestBars(take({ 1: "wrong", 20: "wrong", 21: "wrong" }), bar, 4, 7),
    ).toEqual({ from: 5, to: 5 });
    // Never the whole of what was played, and nothing to loop in a single bar.
    expect(weakestBars(take({ 0: "wrong", 4: "wrong" }), bar, 0, 1)).toEqual({
      from: 0,
      to: 0,
    });
    expect(weakestBars(take({ 0: "wrong" }), bar, 0, 0)).toBeNull();
  });

  it("starts at 70% of the musician's speed, in steps of 5, never under 40%", () => {
    expect(drillStart({ from: 2, to: 3 }, 100)).toMatchObject({
      from: 2,
      to: 3,
      target: 100,
      speed: 70,
    });
    expect(drillStart({ from: 0, to: 0 }, 85).speed).toBe(60);
    expect(drillStart({ from: 0, to: 0 }, 50).speed).toBe(40);
    expect(drillStart({ from: 0, to: 0 }, 40).speed).toBe(40);
  });

  it("runs a scripted session: misses, clean passes, a retry, then back to the whole piece", () => {
    let drill = drillStart({ from: 2, to: 3 }, 100);
    const steps: string[] = [];
    const speeds: number[] = [];
    // miss, miss (slows), clean, clean (faster), miss, clean (the retry), clean (faster) ...
    const script = [
      false,
      false,
      true,
      true,
      false,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
    ];
    for (const clean of script) {
      const next = drillNext(drill, clean);
      drill = next.drill;
      steps.push(next.step);
      speeds.push(drill.speed);
      if (next.step === "done") break;
    }
    expect(steps).toEqual([
      "again",
      "slower", // two misses at 70%: down to 60%
      "again",
      "faster", // two clean at 60%: 70%
      "again",
      "again",
      "faster", // a miss, then the retry and one more clean: 80%
      "again",
      "faster", // 90%
      "again",
      "faster", // 100%, the musician's own speed
      "again",
      "done", // clean twice there: back to the whole piece
    ]);
    expect(speeds).toEqual([
      70, 60, 60, 70, 70, 70, 80, 80, 90, 90, 100, 100, 100,
    ]);
    expect(drill.takes).toBe(13);
  });

  it("doesn't slow below 40% or speed past the musician's speed", () => {
    let drill = drillStart({ from: 0, to: 0 }, 50); // 40%
    for (let i = 0; i < 6; i++) drill = drillNext(drill, false).drill;
    expect(drill.speed).toBe(40);
    drill = drillNext(drill, true).drill;
    const { drill: up, step } = drillNext(drill, true);
    expect([up.speed, step]).toEqual([50, "faster"]);
    expect(drillNext(drillNext(up, true).drill, true).step).toBe("done");
  });
});

describe("Play It as Written: leaving it", () => {
  it("puts the practice speed back, so Wait for Me plays at the tempo it shows", () => {
    const lab = { clock: { speed: 0.6 } };
    const scope: Record<string, any> = { __mode: {}, lab };
    runScript(
      cutScript(
        "sight-reading-listen.html",
        "__mode.stop =",
        "function tunesMode(",
      ),
      scope,
    );
    scope.__mode.stop();
    expect(lab.clock.speed).toBe(1);
  });
});

describe("Play It as Written: a passage from a file", () => {
  const cut = (heads: string[]) =>
    heads
      .map((head) =>
        cutScript("sight-reading-listen.html", head, "function tunesMode("),
      )
      .join("\n");
  // lab.score.pitch: what an instrument that reads in B flat, E flat or F writes for a concert pitch.
  const up: Record<string, number> = { C: 0, Bb: 2, Eb: 9, F: 7 };
  const pitch = (_: number, { transpose }: { transpose: string }) => ({
    midi: 69,
    written: 69 + up[transpose]!,
  });

  it.each([
    ["guitar and bass", -12],
    ["B flat clarinet", -2],
    ["alto sax", -9],
    ["tenor sax", -14],
    ["baritone sax", -21],
    ["horn", -7],
    ["E flat clarinet", 3],
    ["piccolo", 12],
    ["clarinet in A", -3],
    ["trumpet in D", 2],
  ])("the microphone hears a %s where its part is written", (_, transpose) => {
    const setting = { input: { value: "mic" }, reads: { value: "C" } };
    const shift = runScript(
      `${cut(["function choose(", "function ready(", "function setReads(", "function readsShift(", "function shiftOf("])} choose(); return readsShift();`,
      {
        lab: { excerpt: { transpose, notes: [] }, score: { pitch } },
        setting,
        octaveShift: 0,
        $: () => ({ value: "excerpt" }),
      },
    );
    expect(shift).toBe(-transpose);
  });
  it.each([
    ["C", 0],
    ["Bb", 2],
    ["Bb-tenor", 14],
    ["Eb", 9],
    ["Eb-baritone", 21],
    ["F", 7],
  ])("my instrument reads %s: written %i half steps above", (reads, up) => {
    const shift = runScript(
      `${cut(["function readsShift(", "function shiftOf("])} return readsShift();`,
      {
        lab: { score: { pitch } },
        setting: { input: { value: "mic" }, reads: { value: reads } },
        octaveShift: 0,
      },
    );
    expect(shift).toBe(up);
  });
  it("hears a piece from the library where its part is written too", async () => {
    const scope: Record<string, any> = {
      lab: {
        library: { open: async () => ({}) },
        reading: { open: async () => ({ transpose: -12, notes: [] }) },
        score: { pitch },
      },
      library: [{ id: "low", title: "Low" }],
      setting: { input: { value: "mic" }, reads: { value: "C" } },
      $: () => ({ value: "lib:low" }),
    };
    const heads = [
      "async function chooseLibrary(",
      "function ready(",
      "function setReads(",
      "function readsShift(",
      "function shiftOf(",
    ];
    const shift = await runScript(
      `${cut(heads)} return chooseLibrary("lib:low").then(readsShift);`,
      scope,
    );
    expect(shift).toBe(12);
  });
  it("leaves the musician's own choice alone for concert-pitch music", () => {
    const setting = { input: { value: "mic" }, reads: { value: "Bb" } };
    runScript(
      `${cut(["function choose(", "function ready(", "function setReads("])} choose();`,
      {
        lab: { excerpt: { transpose: 0, notes: [] }, score: { pitch } },
        setting,
        ownReads: "Bb",
        $: () => ({ value: "excerpt" }),
      },
    );
    expect(setting.reads.value).toBe("Bb");
  });
  it("gives the musician's own reading back after a transposing file, and keeps only that one", () => {
    const setting = { input: { value: "mic" }, reads: { value: "C" } };
    const scope: Record<string, any> = {
      lab: { excerpt: { transpose: -2, notes: [] }, score: { pitch } },
      setting,
      ownReads: "C",
      $: () => ({ value: "excerpt" }),
    };
    const { choose, preferences } = runScript(
      `${cut(["function choose(", "function ready(", "function setReads(", "const preferences ="])} return { choose, preferences };`,
      scope,
    );
    choose();
    expect(setting.reads.value).toBe("Bb");
    expect(preferences().reads).toBe("C");
    scope.lab.excerpt = { transpose: 0, notes: [] };
    choose();
    expect(setting.reads.value).toBe("C");
  });
  it("leaves a tune chosen before the library came alone", () => {
    const on: Record<string, () => void> = {};
    const scope: Record<string, any> = {
      wantedLibrary: "lib:old",
      choose: () => {},
      save: () => {},
      $: (id: string) => ({
        addEventListener: (type: string, then: () => void) =>
          (on[`${id} ${type}`] = then),
      }),
    };
    runScript(cut(['$("tune").addEventListener("change"']), scope);
    on["tune change"]!();
    expect(scope.wantedLibrary).toBeNull();
    scope.wantedLibrary = "lib:old";
    scope.$ = () => standIn({ options: [{ value: "mine" }] });
    runScript(`${cut(["function useOpened("])} useOpened("a", {});`, scope);
    expect(scope.wantedLibrary).toBeNull();
    scope.wantedLibrary = "lib:old";
    Object.assign(scope, {
      listening: false,
      asking: null,
      waiting: () => false,
      setting: { timing: { value: "free" }, input: { value: "keys" } },
      $: () => standIn(),
      written: [],
    });
    void runScript(`${cut(["async function start("])} return start();`, scope);
    expect(scope.wantedLibrary).toBeNull();
  });
  it("stops what it was playing when other bars are chosen", () => {
    let stopped = 0;
    runScript(`${cut(["function setBars("])} setBars();`, {
      stopReplay: () => stopped++,
      passage: { bars: 8 },
      $: () => ({ value: "1" }),
    });
    expect(stopped).toBe(1);
  });
  it("in your own time, waits for the last note even when others are played twice", () => {
    const run = (next: number) => {
      let finished = false;
      const notes = [1, 2, 3].map((time) => ({ time, duration: 0.2 }));
      runScript(`${cut(["function checkFreeEnd("])} checkFreeEnd();`, {
        lab: { clock: { inputTime: () => 20 }, reading: {} },
        written: [{}, {}, {}],
        currentNotes: () => notes,
        lastHeardAt: 3,
        liveMarks: () => ({ marks: [], next }),
        finish: () => (finished = true),
      });
      return finished;
    };
    expect(run(2)).toBe(false);
    expect(run(-1)).toBe(true);
  });
});

const nameBlock = source
  .split("/* name-math:start */")[1]!
  .split("/* name-math:end */")[0]!;
const writtenName = new Function(`${nameBlock}; return writtenName;`)() as (
  midi: number,
  key: string | null,
) => string;

describe("Play It as Written: notes named as the staff prints them", () => {
  it.each([
    ["Eb", [63, 65, 67, 68, 70, 72, 74], "E♭4 F4 G4 A♭4 B♭4 C5 D5"],
    ["Gb", [66, 68, 70, 71, 73, 75, 77], "G♭4 A♭4 B♭4 C♭5 D♭5 E♭5 F5"],
    ["C#", [61, 63, 65, 66, 68, 70, 72], "C♯4 D♯4 E♯4 F♯4 G♯4 A♯4 B♯4"],
    ["D", [61, 62, 66, 73], "C♯4 D4 F♯4 C♯5"],
    // The raised seventh of a minor key, a letter under its tonic.
    ["Dm", [61, 62, 70], "C♯4 D4 B♭4"],
    ["Cm", [59, 60, 63, 68], "B3 C4 E♭4 A♭4"],
    ["G#m", [67, 68], "F𝄪4 G♯4"],
    // No key given reads as C.
    [null, [61, 63, 66, 68, 70], "C♯4 E♭4 F♯4 A♭4 B♭4"],
  ] as const)("in %s", (key, midis, words) => {
    expect(midis.map((midi) => writtenName(midi, key)).join(" ")).toBe(words);
  });

  it("agrees with the staff's own speller in every key", () => {
    const signs: Record<string, string> = {
      "-2": "𝄫",
      "-1": "♭",
      "0": "",
      "1": "♯",
      "2": "𝄪",
    };
    const major = "C G D A E B F# C# F Bb Eb Ab Db Gb Cb".split(" ");
    const minor = "A E B F# C# G# D# A# D G C F Bb Eb Ab".split(" ");
    for (const key of [...major, ...minor.map((tonic) => `${tonic}m`)]) {
      const isMinor = key.endsWith("m");
      const tonic = key.replace(/m$/, "");
      const fifths = isMinor
        ? Key.minorKey(tonic).alteration
        : Key.majorKey(tonic).alteration;
      const spell = speller(fifths, isMinor ? Note.chroma(tonic)! : null);
      for (let midi = 48; midi < 84; midi++) {
        const { letter, alter, octave } = spell(midi);
        expect(writtenName(midi, key), `${midi} in ${key}`).toBe(
          `${"CDEFGAB"[letter]}${signs[alter]}${octave}`,
        );
      }
    }
  });
});

describe("Play It as Written: waiting for a transposing part", () => {
  /** What the tool makes of a sound (concert pitch) while it waits for the written note. */
  function waiting(written: number[], transpose: number, sound: number) {
    const said: string[] = [];
    runScript(
      `${cutScript("sight-reading-listen.html", "const partShift =")}
       ${cutScript("sight-reading-listen.html", "function heard(note) {")}
       heard({ pitch: sound, time: 1 });`,
      {
        select: { passage: { value: "excerpt" } },
        lab: { excerpt: { transpose } },
        sound,
        sounding: [],
        prune: (list: unknown) => list,
        running: true,
        steps: [{ pitches: written }],
        index: 0,
        got: new Set(),
        isBleed: () => false,
        judgeHeard: (pitch: number, pitches: number[]) =>
          pitches.some((p) => (((pitch - p) % 12) + 12) % 12 === 0)
            ? "right"
            : "wrong",
        advance: () => said.push("right"),
        wrongNote: (midi: number) => said.push(`wrong ${midi}`),
      },
    );
    return said[0];
  }

  it("takes the note the part sounds, and says a wrong one as the player reads it", () => {
    // B♭ clarinet (sounds a tone lower), alto sax (a sixth lower), horn in F, guitar, concert pitch.
    for (const transpose of [-2, -9, -7, -12, 0])
      for (const written of [60, 66, 71, 74]) {
        expect(waiting([written], transpose, written + transpose)).toBe(
          "right",
        );
        expect(waiting([written], transpose, written + transpose + 1)).toBe(
          `wrong ${written + 1}`,
        );
      }
    // A written C from a clarinet at concert C is a written D, so it is wrong.
    expect(waiting([60], -2, 60)).toBe("wrong 62");
  });
});

it("Play It as Written: a run with nothing right is no best", () => {
  const isBest = (head: string, bests: object, points: number) =>
    runScript(`${cutScript("sight-reading-listen.html", head)} return best;`, {
      ...{ bests, key: "k", percent: points, result: { score: points } },
    });
  for (const head of ["const best = percent", "const best = result.score"]) {
    expect(isBest(head, {}, 0)).toBe(false);
    expect(isBest(head, {}, 40)).toBe(true);
    expect(isBest(head, { k: 40 }, 40)).toBe(false);
  }
});

describe("Play It as Written: the microphone goes off", () => {
  const FILE = "sight-reading-listen.html";
  const listen = (mode: string, scope: Record<string, any>) => {
    let changed: (on: boolean) => void = () => {};
    scope.lab.mic = { onChange: (then: typeof changed) => (changed = then) };
    runScript(cutScript(FILE, "lab.mic.onChange((on) =>", mode), scope);
    changed(false);
  };
  const take = (timing: string, running: boolean, input = "mic") => {
    const said: string[] = [];
    const scope: Record<string, any> = {
      lab: { clock: { running } },
      listening: true,
      setting: { input: { value: input }, timing: { value: timing } },
      stopListening: () => (scope.listening = false),
      say: (text: string) => said.push(text),
    };
    listen("function tunesMode(", scope);
    return [scope.listening, said.length];
  };
  it("ends the take unscored, in both timings", () => {
    expect(take("beat", true)).toEqual([false, 1]);
    expect(take("free", false)).toEqual([false, 1]);
  });
  it("still scores a take whose music is over, and leaves MIDI alone", () => {
    expect(take("beat", false)).toEqual([true, 0]);
    expect(take("beat", true, "midi")).toEqual([true, 0]);
  });

  const wait = (running: boolean, clock: boolean) => {
    const calls: string[] = [];
    listen("function waitMode(", {
      lab: { clock: { running: clock } },
      micInput: () => true,
      running,
      stop: () => calls.push("stop"),
      stopAll: () => calls.push("stopAll"),
    });
    return calls;
  };
  it("Wait for me keeps its place, a run in time ends, and nothing else happens", () => {
    expect(wait(true, false)).toEqual(["stop"]);
    expect(wait(false, true)).toEqual(["stopAll"]);
    expect(wait(false, false)).toEqual([]);
  });
});

describe("Play It as Written: a Library piece still opening", () => {
  const cut = (heads: string[]) =>
    heads
      .map((head) =>
        cutScript("sight-reading-listen.html", head, "function tunesMode("),
      )
      .join("\n");
  function choosing() {
    const made: Record<string, any> = { tune: { value: "lib:a" } };
    const button = { disabled: false };
    const files: Record<string, (file: unknown) => void> = {};
    const scope: Record<string, any> = {
      $: (id: string) => (made[id] ??= standIn({ playing: true })),
      startButton: () => button,
      passage: { title: "Old" },
      opening: null,
      listening: false,
      asking: null,
      drill: null,
      library: [{ id: "a" }, { id: "b" }],
      ready: vi.fn(),
      stopReplay: () => {},
      lab: {
        library: {
          open: ({ id }: { id: string }) =>
            new Promise((done) => (files[id] = done)),
        },
        reading: { open: async (file: unknown) => file },
        clock: { running: false },
      },
      setting: { timing: { value: "free" }, input: { value: "keys" } },
    };
    const run = runScript(
      `${cut(["const waiting =", "function choose(", "async function chooseLibrary(", "function stopListening(", "async function start("])}
       return { choose, start, stopListening };`,
      scope,
    );
    const settle = () => new Promise((done) => setTimeout(done));
    return { scope, button, files, settle, ...run };
  }
  it("holds Start until it's here", async () => {
    const { scope, button, files, settle, choose, start } = choosing();
    choose();
    expect(button.disabled).toBe(true);
    await start();
    expect([scope.listening, scope.$("start").playing]).toEqual([false, false]);
    files.a!({ title: "New" });
    await settle();
    expect(scope.passage.title).toBe("New");
    expect(button.disabled).toBe(false);
  });
  it("gives way to another chosen meanwhile", async () => {
    const { scope, button, files, settle, choose } = choosing();
    choose();
    scope.$("tune").value = "lib:b";
    choose();
    files.a!({ title: "A" });
    await settle();
    expect([scope.passage.title, button.disabled]).toEqual(["Old", true]);
    files.b!({ title: "B" });
    await settle();
    expect([scope.passage.title, button.disabled]).toEqual(["B", false]);
    expect(scope.ready).toHaveBeenCalledOnce();
  });
  it("a take ended by a change isn't scored later as the next one", () => {
    const { scope, stopListening } = choosing();
    scope.scoring = 7;
    scope.clearTimeout = vi.fn();
    stopListening();
    expect(scope.clearTimeout).toHaveBeenCalledWith(7);
  });
});

describe("Play It as Written: a loop and the settings", () => {
  /** Changes one setting while the bars loop, or (`drill` null) while a loop is offered. */
  function change(key: string, value: string, drill: object | null = {}) {
    const on: Record<string, () => void> = {};
    const field = (id: string, value: string) => ({
      value,
      addEventListener: (_: string, run: () => void) => (on[id] = run),
    });
    const loop = { hidden: false };
    const setting: Record<string, any> = {
      timing: field("timing", "beat"),
      input: field("input", "mic"),
      speed: field("speed", "100"),
    };
    const endDrill = vi.fn();
    const scope: Record<string, any> = {
      setting,
      drill,
      offer: { from: 2, to: 2 },
      listening: false,
      endDrill,
      $: (id: string) => (id === "loop" ? loop : standIn()),
    };
    runScript(
      `${cutScript("sight-reading-listen.html", "function showInput(changed)")}
       for (const [key, el] of Object.entries(setting))
       ${cutScript("sight-reading-listen.html", 'el.addEventListener("change"')}`,
      scope,
    );
    setting[key].value = value;
    on[key]!();
    return {
      ended: endDrill.mock.calls.length,
      offered: !loop.hidden,
      setting,
    };
  }
  it("end together when the keys on screen move the timing to My own pace", () => {
    const { ended, setting } = change("input", "keys");
    expect(setting.timing.value).toBe("free");
    expect(ended).toBe(1);
    expect(change("input", "keys", null).offered).toBe(false);
  });
  it("still end with a change of Timing or Speed, and with no other", () => {
    expect(change("timing", "free").ended).toBe(1);
    expect(change("speed", "80").ended).toBe(1);
    expect(change("speed", "80", null).offered).toBe(false);
    expect(change("input", "midi").ended).toBe(0);
    expect(change("input", "midi", null).offered).toBe(true);
  });
});

describe("Play It as Written: your own passage, and the tune practised before it", () => {
  const cut = (head: string) =>
    cutScript("sight-reading-listen.html", head, "function tunesMode(");
  /** Opens the tool with what it saved before; `choose` picks from the Tune menu, `kept` is what it saves. */
  const open = async (saved: object, excerpt: object | null) => {
    const tune = {
      value: "",
      listener: () => {},
      addEventListener: (_: string, then: () => void) =>
        void (tune.listener = then),
    };
    const scope: Record<string, any> = {
      TUNES: [{ id: "ode-to-joy" }, { id: "greensleeves" }],
      library: [],
      setting: { reads: { value: "C" } },
      ownReads: "C",
      save: () => {},
      choose: () => {},
      showInput: () => {},
      $: (id: string) => (id === "tune" ? tune : {}),
      lab: {
        excerpt,
        settings: { values: { tune: "ode-to-joy" } },
        load: async () => saved,
      },
    };
    const kept = runScript(
      `${["let ownTune =", "const preferences =", "lab.load().then(", '$("tune").addEventListener("change"'].map(cut).join("\n")}
       return preferences;`,
      scope,
    ) as () => { tune: string };
    await Promise.resolve();
    await Promise.resolve();
    return {
      tune,
      kept: () => kept().tune,
      choose: (id: string) => {
        tune.value = id;
        tune.listener();
      },
    };
  };

  it("shows a tune once the passage is gone, and it is the one from before", async () => {
    const passage = await open({ tune: "greensleeves" }, { title: "Mine" });
    expect(passage.tune.value).toBe("excerpt");
    expect(passage.kept()).toBe("greensleeves");
    const after = await open({ tune: passage.kept() }, null);
    expect(after.tune.value).toBe("greensleeves");
    // Kept as the tune by an earlier version: the menu isn't left blank.
    const old = await open({ tune: "excerpt" }, null);
    expect(old.tune.value).toBe("ode-to-joy");
    expect(old.kept()).toBe("ode-to-joy");
  });

  it("keeps the tune chosen from the menu", async () => {
    const { choose, kept } = await open({}, { title: "Mine" });
    choose("greensleeves");
    expect(kept()).toBe("greensleeves");
    choose("excerpt");
    expect(kept()).toBe("greensleeves");
  });
});
