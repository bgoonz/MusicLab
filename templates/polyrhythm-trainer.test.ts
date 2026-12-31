import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { cutScript, runScript, standIn } from "./cut-script";
import { parseToolFile } from "../packages/protocol/src/index";
import { OnsetDetector } from "../packages/sdk/src/input/analysis";
import {
  clapAudio,
  detectAll,
  planClaps,
} from "../packages/sdk/src/input/clap-audio";
import { matchPerformance } from "../packages/sdk/src/input/match";

/**
 * Clapping a polyrhythm into the microphone, end to end without a browser: synthetic claps (with
 * timing jitter, missed and extra claps), room noise and the tool's marimba coming back through the
 * speaker, run through the onset detector the microphone worklet runs, then the template's own clap
 * logic (the block between `clap-math:start` and `clap-math:end`, pure, so it runs here as is), then
 * lab.score.match as the tool scores it.
 */
const source = readFileSync(
  new URL("./polyrhythm-trainer.html", import.meta.url),
  "utf8",
);
const block = /\/\* clap-math:start \*\/([\s\S]*?)\/\* clap-math:end \*\//.exec(
  source,
)![1]!;

type Voice = "a" | "b";
interface Hit {
  voice: Voice;
  time: number;
  id: number;
  pass: number;
}
interface Group {
  time: number;
  hits: Hit[];
}
interface Sound {
  time: number;
  velocity: number;
  click: boolean;
}
interface Echo {
  level: number;
  bright: number | null;
}
type Heard =
  | { kind: "clap"; voices: Voice[]; offset: number; at: number }
  | { kind: "echo"; learn: Echo | null }
  | { kind: "other"; voice: Voice }
  | { kind: "extra" };
interface ClapMath {
  groupHits(hits: Hit[]): Group[];
  hitWindow(groups: Group[], i: number): number;
  nearestGroup(groups: Group[], time: number): number;
  soundAt(sounds: Sound[], time: number): Sound | null;
  judgeClap(
    onset: { time: number; level: number; bright?: number },
    context: {
      groups: Group[];
      sounds: Sound[];
      mine: Voice[];
      echo: Echo | null;
    },
  ): Heard;
  learnEcho(echo: Echo | null, heard: Echo): Echo;
}
const math = new Function(
  `${block}; return { groupHits, hitWindow, nearestGroup, soundAt, judgeClap, learnEcho };`,
)() as ClapMath;

const RATE = 48000;
const PITCH_HZ = { a: 784, b: 262 }; // G5 and C4, the tool's two marimba voices

interface Run {
  ratio: [number, number];
  bpm: number;
  mine: Voice[];
  noise?: number;
  speaker?: number;
  guide?: boolean;
  jitter?: number;
  missed?: number;
  extras?: number;
  latency?: number;
  seed?: number;
  cycles?: number;
}

/**
 * Plays `cycles` cycles after a one-bar count-in: the first cycle is for listening (both voices
 * sound), then the tool plays the voice that isn't yours (and yours quietly with the guide), and you
 * clap yours. `latency` delays the speaker's sound reaching the microphone (an uncalibrated device).
 */
function simulate(run: Run) {
  const [a, b] = run.ratio;
  const count = (voice: Voice) => (voice === "a" ? a : b);
  const length = (b * 60) / run.bpm;
  const beat = 60 / run.bpm;
  const cycles = run.cycles ?? 5;
  const start = 0.5 + b * beat; // after the warm-up and the count-in
  // The count-in clicks: short and bright, like a clap.
  const sounds: Sound[] = Array.from({ length: b }, (_, k) => ({
    time: 0.5 + k * beat,
    velocity: 1,
    click: true,
  }));
  const speakerNotes: { time: number; hz: number; level: number }[] = [];
  const clicks = sounds.map((sound) => ({
    time: sound.time,
    level: (run.speaker ?? 0) * 0.6,
  }));
  const hits: Hit[] = [];
  const expected: Record<Voice, { time: number; pass: number; id: number }[]> =
    { a: [], b: [] };
  const targets: Record<Voice, number[]> = { a: [], b: [] };
  for (let pass = 0; pass < cycles; pass++)
    for (const voice of ["a", "b"] as Voice[])
      for (let k = 0; k < count(voice); k++) {
        const time = start + pass * length + (k / count(voice)) * length;
        hits.push({ voice, time, id: k, pass });
        const yours = pass > 0 && run.mine.includes(voice);
        if (yours) {
          expected[voice].push({ time, pass, id: k });
          targets[voice].push(time);
        }
        if (!yours || run.guide) {
          // As the template plays them: an accented first note (soft while you clap it), the guide
          // at 30%.
          const clapping = pass > 0 && run.mine.length > 0;
          const velocity =
            (k === 0 ? (clapping ? 0.25 : 0.95) : 0.7) * (yours ? 0.3 : 1);
          sounds.push({ time, velocity, click: false });
          speakerNotes.push({
            time: time + (run.latency ?? 0),
            hz: PITCH_HZ[voice],
            level: (run.speaker ?? 0) * velocity,
          });
        }
      }
  // The player claps every note of their voices once: a shared downbeat is one clap.
  const moments = [...new Set([...targets.a, ...targets.b])].sort(
    (x, y) => x - y,
  );
  const plan = planClaps(moments, {
    jitter: run.jitter ?? 0.012,
    missed: run.missed ?? 0,
    extras: run.extras ?? 0,
    seed: run.seed ?? 3,
  });
  const audio = clapAudio({
    sampleRate: RATE,
    seconds: start + cycles * length + 1,
    claps: run.speaker
      ? [
          ...plan.claps,
          ...clicks.map((c) => ({ ...c, time: c.time + (run.latency ?? 0) })),
        ]
      : plan.claps,
    noise: run.noise ?? 0,
    bleed: run.speaker ? speakerNotes : [],
    seed: (run.seed ?? 3) + 11,
  });
  const onsets = detectAll(
    new OnsetDetector({ sampleRate: RATE }),
    audio,
    RATE,
  );

  // The template's onOnset, with the hits it knows at each moment (this cycle, the one before and the next).
  const played: Record<Voice, number[]> = { a: [], b: [] };
  let echo: Echo | null = null;
  const kinds: Heard["kind"][] = [];
  for (const onset of onsets) {
    const cycle = Math.floor((onset.time - start + 0.2) / length);
    const known = hits.filter(
      (hit) => hit.pass >= cycle - 1 && hit.pass <= cycle + 1,
    );
    const heard = math.judgeClap(onset, {
      groups: math.groupHits(known),
      sounds: sounds.filter((sound) => sound.time < onset.time + 0.2),
      mine: run.mine,
      echo,
    });
    kinds.push(heard.kind);
    if (heard.kind === "echo") {
      if (heard.learn) echo = math.learnEcho(echo, heard.learn);
      continue;
    }
    if (onset.time < start - 0.2 || onset.time < start + length - 0.2) continue; // count-in and the listening cycle
    if (heard.kind === "clap")
      for (const voice of heard.voices) played[voice].push(onset.time);
    else played[run.mine[0]!].push(onset.time);
  }

  const missMs = Math.min(150, ((beat * b) / Math.max(a, b)) * 400);
  const results = Object.fromEntries(
    run.mine.map((voice) => [
      voice,
      matchPerformance(expected[voice], played[voice], { missMs }),
    ]),
  ) as Record<Voice, ReturnType<typeof matchPerformance>>;
  // What a perfect judge would give: every clap made matched, every extra an extra.
  const clapped = new Set(
    plan.claps.filter((c) => !c.extra).map((c) => moments[c.target!]),
  );
  const intended = Object.fromEntries(
    run.mine.map((voice) => [
      voice,
      targets[voice].filter((t) => clapped.has(t)).length,
    ]),
  ) as Record<Voice, number>;
  const plannedExtras = plan.claps.filter((c) => c.extra).length;
  // Credited claps that no hand made: the speaker's notes taken for the player.
  const real = plan.claps.map((c) => c.time);
  const phantoms = Object.values(played)
    .flat()
    .filter((time) => !real.some((t) => Math.abs(t - time) < 0.03)).length;
  return { results, intended, plannedExtras, phantoms, kinds, expected, plan };
}

describe("Polyrhythm Trainer manifest", () => {
  it("offers the microphone for clapping, with its permission", () => {
    const { manifest } = parseToolFile(source);
    expect(manifest.version).toBe(19);
    expect(manifest.permissions).toContain("microphone");
    const input = manifest.settings!.find((s) => s.key === "input")!;
    expect(
      (input as { options: { value: string }[] }).options.map((o) => o.value),
    ).toEqual(["tap", "mic"]);
    expect(manifest.instructions).toMatch(/headphones/);
  });
});

describe("clap logic", () => {
  const hit = (voice: Voice, time: number, id = 0): Hit => ({
    voice,
    time,
    id,
    pass: 0,
  });

  it("groups the shared downbeat into one moment with both voices", () => {
    const groups = math.groupHits([
      hit("a", 0),
      hit("b", 0),
      hit("a", 0.667, 1),
      hit("b", 1, 1),
    ]);
    expect(groups.map((g) => g.hits.length)).toEqual([2, 1, 1]);
  });

  it("narrows the window with the tempo and the ratio, between 40 and 150 ms", () => {
    // 3 against 2 at 60: notes a third of a second apart or more: 150 ms.
    const slow = math.groupHits([hit("a", 0), hit("b", 1), hit("a", 0.667)]);
    expect(math.hitWindow(slow, 0)).toBeCloseTo(0.15);
    // 5 against 4 at 160: a voice's notes 75 ms from the other's: 40 ms (never under).
    const fast = math.groupHits([hit("a", 0.3), hit("b", 0.375)]);
    expect(math.hitWindow(fast, 0)).toBeCloseTo(0.04);
    const mid = math.groupHits([hit("a", 0), hit("b", 0.2)]);
    expect(math.hitWindow(mid, 1)).toBeCloseTo(0.1);
  });

  it("takes a clap for the nearest note of yours, both voices on a shared beat", () => {
    const groups = math.groupHits([
      hit("a", 1),
      hit("b", 1),
      hit("a", 1.667, 1),
      hit("b", 2, 1),
    ]);
    const context = { groups, sounds: [], echo: null };
    expect(
      math.judgeClap({ time: 1.02, level: 0.3 }, { ...context, mine: ["b"] }),
    ).toEqual({
      kind: "clap",
      voices: ["b"],
      offset: expect.closeTo(0.02),
      at: 1,
    });
    expect(
      math.judgeClap(
        { time: 0.98, level: 0.3 },
        { ...context, mine: ["a", "b"] },
      ),
    ).toMatchObject({ kind: "clap", voices: ["a", "b"] });
    // The low voice's player clapping the high voice's second note.
    expect(
      math.judgeClap({ time: 1.66, level: 0.3 }, { ...context, mine: ["b"] }),
    ).toEqual({ kind: "other", voice: "a" });
    expect(
      math.judgeClap({ time: 1.35, level: 0.3 }, { ...context, mine: ["b"] }),
    ).toEqual({ kind: "extra" });
  });

  it("ignores the tool's own notes through the speaker, but not a louder or brighter clap with them", () => {
    const groups = math.groupHits([hit("a", 1), hit("b", 1), hit("a", 1.667)]);
    const note = (time: number, velocity = 1) => ({
      time,
      velocity,
      click: false,
    });
    const sounds = [note(1), note(1.667, 0.5)];
    const echo = { level: 0.2, bright: 0.05 };
    // The high voice's half-velocity note comes back (late, on a device whose timing isn't
    // measured): learned per unit of velocity.
    expect(
      math.judgeClap(
        { time: 1.72, level: 0.1, bright: 0.04 },
        { groups, sounds, mine: ["b"], echo: null },
      ),
    ).toEqual({ kind: "echo", learn: { level: 0.2, bright: 0.04 } });
    // On the shared downbeat: the speaker's note alone isn't your clap…
    expect(
      math.judgeClap(
        { time: 1.01, level: 0.24, bright: 0.06 },
        { groups, sounds, mine: ["b"], echo },
      ),
    ).toEqual({ kind: "echo", learn: null });
    // …but a louder clap over it is, and so is a quieter one that is clearly brighter.
    expect(
      math.judgeClap(
        { time: 1.01, level: 0.4, bright: 0.06 },
        { groups, sounds, mine: ["b"], echo },
      ),
    ).toMatchObject({ kind: "clap", voices: ["b"] });
    expect(
      math.judgeClap(
        { time: 1.01, level: 0.2, bright: 0.3 },
        { groups, sounds, mine: ["b"], echo },
      ),
    ).toMatchObject({ kind: "clap", voices: ["b"] });
    // From an older app, with no brightness: loudness alone.
    expect(
      math.judgeClap(
        { time: 1.01, level: 0.2 },
        { groups, sounds, mine: ["b"], echo },
      ),
    ).toEqual({ kind: "echo", learn: null });
    // A clap well above the speaker on the other voice's note is the player's, on the wrong voice.
    expect(
      math.judgeClap(
        { time: 1.67, level: 0.3, bright: 0.3 },
        { groups, sounds, mine: ["b"], echo },
      ),
    ).toEqual({ kind: "other", voice: "a" });
    // Count-in clicks are ignored but not learned from (they're bright, like a clap).
    expect(
      math.judgeClap(
        { time: 0.5, level: 0.3, bright: 0.5 },
        {
          groups,
          sounds: [{ time: 0.5, velocity: 1, click: true }],
          mine: ["b"],
          echo: null,
        },
      ),
    ).toEqual({ kind: "echo", learn: null });
    expect(math.learnEcho(echo, { level: 0.3, bright: null })).toEqual({
      level: expect.closeTo(0.23),
      bright: 0.05,
    });
  });
});

describe("clapping into the microphone, from audio to score", () => {
  const cases: [string, Run][] = [
    [
      "3:2 low voice at 60, quiet room",
      { ratio: [3, 2], bpm: 60, mine: ["b"] },
    ],
    [
      "3:2 low voice at 60, speaker and room noise",
      { ratio: [3, 2], bpm: 60, mine: ["b"], speaker: 0.3, noise: 0.02 },
    ],
    [
      "3:2 high voice at 100, loud speaker, uncalibrated (speaker 80 ms late)",
      { ratio: [3, 2], bpm: 100, mine: ["a"], speaker: 0.4, latency: 0.08 },
    ],
    [
      "4:3 high voice at 90, speaker, missed and extra claps",
      {
        ratio: [4, 3],
        bpm: 90,
        mine: ["a"],
        speaker: 0.25,
        noise: 0.01,
        missed: 0.15,
        extras: 3,
      },
    ],
    [
      "5:4 low voice at 120, speaker",
      { ratio: [5, 4], bpm: 120, mine: ["b"], speaker: 0.25, jitter: 0.008 },
    ],
    [
      "3:2 both voices at 80 (two hands), listening cycle on the speaker",
      { ratio: [3, 2], bpm: 80, mine: ["a", "b"], speaker: 0.3, noise: 0.01 },
    ],
    [
      "3:2 low voice at 60 with the guide playing your voice quietly",
      { ratio: [3, 2], bpm: 60, mine: ["b"], speaker: 0.3, guide: true },
    ],
  ];

  for (const [name, run] of cases)
    it(name, () => {
      let made = 0;
      let counted = 0;
      for (const seed of [3, 4, 5, 6, 7]) {
        const { results, intended, plannedExtras, phantoms } = simulate({
          ...run,
          seed,
        });
        // Nothing of the speaker's ever counts as a clap, and no clap counts twice.
        expect(phantoms, `seed ${seed}`).toBe(0);
        let extras = 0;
        for (const voice of run.mine) {
          const result = results[voice];
          expect(result.matched).toBeLessThanOrEqual(intended[voice]);
          made += intended[voice];
          counted += result.matched;
          extras += result.extra;
          for (const note of result.results)
            if (note.offsetMs !== null)
              expect(Math.abs(note.offsetMs)).toBeLessThan(
                ((run.jitter ?? 0.012) * 4 + 0.005) * 1000,
              );
        }
        expect(extras, `extras, seed ${seed}`).toBeLessThanOrEqual(
          plannedExtras,
        );
        if (!run.speaker && !run.noise)
          expect(extras, `extras, seed ${seed}`).toBe(plannedExtras);
      }
      // Every clap counts in a quiet room; with the speaker on, a quiet clap under a ringing note
      // can go unheard (clap-onsets.test.ts), so 90% or more.
      if (!run.speaker && !run.noise) expect(counted).toBe(made);
      else expect(counted / made).toBeGreaterThanOrEqual(0.9);
    });

  it("scores a clean run as well as tapping would", () => {
    const { results } = simulate({
      ratio: [3, 2],
      bpm: 72,
      mine: ["b"],
      speaker: 0.3,
      jitter: 0.008,
    });
    expect(results.b.score).toBeGreaterThanOrEqual(90);
    expect(results.b.missed).toBe(0);
  });
});

describe("Polyrhythm Trainer: the count under the grid and speeding up when clean", () => {
  const countBlock =
    /\/\* count-math:start \*\/([\s\S]*?)\/\* count-math:end \*\//.exec(
      source,
    )![1]!;
  const { countLine, cleanSpeed, lcm } = new Function(
    `${countBlock}; return { countLine, cleanSpeed, lcm };`,
  )() as {
    countLine: (a: number, b: number) => string;
    cleanSpeed: (run: number, bpm: number) => number | null;
    lcm: (a: number, b: number) => number;
  };

  it("says the count a teacher would for 3 against 2 and 4 against 3", () => {
    expect(countLine(3, 2)).toBe(
      "Count “1, 2-and, 3”: high plays each number, low plays 1 and 2-and.",
    );
    expect(countLine(2, 3)).toBe(
      "Count “1, 2-and, 3”: low plays each number, high plays 1 and 2-and.",
    );
    expect(countLine(4, 3)).toBe(
      "Count “1-a, 2-and, 3-e”: low plays each number, high plays 1, 1-a, 2-and and 3-e.",
    );
    expect(countLine(7, 4)).toContain("“1, 2-a, 3, 4-and, 5, 6-e, 7”");
  });

  it("falls back to the grid's step numbers when there's no plain spoken count", () => {
    expect(countLine(5, 3)).toBe(
      "Count the 15 steps: 1 . . 4 . 6 7 . . 10 11 . 13 . . (high every 3, low every 5).",
    );
  });

  it("every polyrhythm offered has a count line, over lcm(a, b) steps", () => {
    const ratios = [...source.matchAll(/<option value="(\d):(\d)">/g)];
    expect(ratios.length).toBe(7);
    for (const [, a, b] of ratios) {
      expect(countLine(Number(a), Number(b))).toMatch(/^Count /);
      expect(lcm(Number(a), Number(b))).toBe(Number(a) * Number(b));
    }
    expect(lcm(4, 6)).toBe(12);
  });

  it("speeds up 4 BPM after 4 clean cycles in a row, up to 160", () => {
    expect(cleanSpeed(3, 60)).toBeNull();
    expect(cleanSpeed(4, 60)).toBe(64);
    expect(cleanSpeed(4, 158)).toBe(160);
    expect(cleanSpeed(4, 160)).toBeNull();
  });
});

describe("Polyrhythm Trainer: changing You play while it plays", () => {
  const code = [
    cutScript("polyrhythm-trainer.html", "lab.clock.onBeat("),
    cutScript("polyrhythm-trainer.html", "function scoreCycle(pass) {"),
  ].join("\n");
  /** Plays a cycle as `before`, then another as `after`, and scores the first. */
  function scored(before: Voice[], after: Voice[]) {
    let onBeat: (event: Record<string, unknown>) => void = () => {};
    let voices = before;
    const line = { textContent: "" };
    const scores: number[] = [];
    const saves: object[] = [];
    const expected = { a: [], b: [] } as Record<Voice, unknown[]>;
    const scope: Record<string, any> = {
      a: 3,
      b: 2,
      ratio: "3:2",
      expected,
      played: { a: [0, 1 / 3, 2 / 3].map((t) => 10 + 2 * t), b: [] },
      starts: new Map(),
      scores,
      hits: [],
      sounds: [],
      best: {},
      listening: false,
      current: null,
      pendingRatio: null,
      nextBpm: null,
      speedUp: { checked: false },
      guide: { checked: false },
      count: (voice: Voice) => (voice === "a" ? 3 : 2),
      yours: () => voices,
      windows: () => ({ missMs: 100 }),
      signed: String,
      summarise: () => {},
      $: (id: string) => (id === "cycle" ? line : standIn()),
      preferences: () => structuredClone(scope.best),
      lab: standIn({
        save: (best: object) => saves.push(best),
        clock: standIn({
          bpm: 60,
          speed: 1,
          inputTime: () => 13,
          onBeat: (handler: typeof onBeat) => (onBeat = handler),
        }),
        score: { match: matchPerformance },
      }),
    };
    runScript(code, scope);
    const beat = (bar: number, at: number) =>
      onBeat({
        time: 10 + bar * 2 + at,
        bar,
        beat: at,
        bpm: 60,
        countingIn: false,
        ui: (draw: () => void) => at && draw(),
      });
    beat(0, 0);
    voices = after;
    beat(1, 0);
    beat(1, 1);
    return { line: line.textContent, scores, saves };
  }

  it("scores the cycle before with the voice played in it", () => {
    expect(scored(["a"], ["a"]).line).toContain("3 of 3");
    expect(scored(["a"], ["b"]).line).toContain("3 of 3");
    expect(scored(["a"], ["b"]).scores).toEqual(scored(["a"], ["a"]).scores);
  });
  it("doesn't score a cycle that was only listened to", () => {
    expect(scored([], ["a"]).scores).toEqual([]);
  });
  it("saves a new best at once: a routine moves on without a Stop", () => {
    const { scores, saves } = scored(["a"], ["a"]);
    expect(saves).toEqual([{ "3:2": { score: scores[0], bpm: 60 } }]);
    expect(scored([], ["a"]).saves).toEqual([]);
  });
});

describe("Polyrhythm Trainer: a cycle keeps the tempo and the taps it was laid out with", () => {
  const cut = (head: string) => cutScript("polyrhythm-trainer.html", head);
  /** Plays cycles of 2 beats at 60 BPM; `during(bar, beat, scope)` runs after each beat is laid out. */
  function play(
    bars: number,
    during: (bar: number, beat: number, scope: Record<string, any>) => void,
    first: Record<string, any> = {},
  ) {
    let onBeat: (event: Record<string, unknown>) => void = () => {};
    let changed: (event: unknown) => void = () => {};
    const asked: [number, number][] = [];
    const clock = {
      ...{ bpm: 60, speed: 1, running: true },
      onBeat: (then: typeof onBeat) => (onBeat = then),
      setBpm: (bpm: number, time: number) => {
        asked.push([bpm, time]);
        clock.bpm = bpm;
      },
    };
    const scope: Record<string, any> = {
      ...{ a: 3, b: 2, ratio: "3:2", listening: false, current: null },
      ...{ pendingRatio: null, nextBpm: null, hits: [], sounds: [] },
      expected: { a: [], b: [] },
      played: { a: [], b: [] },
      starts: new Map(),
      credited: new Map(),
      guide: { checked: false },
      count: (voice: Voice) => (voice === "a" ? 3 : 2),
      yours: () => ["a"],
      missMs: () => 100,
      scoreCycle: () => {},
      tempo: {
        addEventListener: (_: string, then: typeof changed) => (changed = then),
      },
      lab: standIn({ clock }),
      ...first,
    };
    scope.ask = (bpm: number) => changed({ detail: { bpm } });
    runScript(
      [
        cut("lab.clock.onBeat("),
        cut('tempo.addEventListener("change"'),
        cut("function forget(pass) {"),
        "scope.forget = forget;",
      ].join("\n"),
      Object.assign(scope, { scope }),
    );
    let time = 10;
    for (let bar = 0; bar < bars; bar++)
      for (let beat = 0; beat < 2; beat++) {
        const { bpm } = clock;
        onBeat({
          ...{ time, bar, beat, bpm, countingIn: false },
          ui: (draw: () => void) => draw(),
        });
        during(bar, beat, scope);
        time += 60 / clock.bpm;
      }
    return { scope, asked };
  }

  it("takes a tempo changed while it plays on the next downbeat", () => {
    const { scope, asked } = play(3, (bar, beat, { ask }) => {
      if (bar === 0 && beat === 0) ask(120);
    });
    expect(asked).toEqual([[120, 12]]);
    expect(
      [...scope.starts.values()].map(({ start, length, bpm }) => [
        start,
        length,
        bpm,
      ]),
    ).toEqual([
      [10, 2, 60],
      [12, 1, 120],
      [13, 1, 120],
    ]);
  });

  it("doesn't count taps from the count-in, but keeps an early first one", () => {
    const { scope } = play(1, () => {}, {
      played: { a: [8, 9, 9.95], b: [] },
    });
    expect(scope.played.a).toEqual([9.95]);
  });

  it("lets go of notes and taps from cycles long past", () => {
    const { scope } = play(6, (bar, beat, { played }) => {
      if (beat === 0) played.a.push(10 + bar * 2);
    });
    expect(scope.expected.a).toHaveLength(18);
    scope.forget(4);
    expect(scope.expected.a.map((note: { pass: number }) => note.pass)).toEqual(
      [4, 4, 4, 5, 5, 5],
    );
    expect(scope.played.a).toEqual([18, 20]);
    scope.forget(-1); // the first cycles have nothing before them
    expect(scope.expected.a).toHaveLength(6);
  });
});

describe("Polyrhythm Trainer: the sound can't start", () => {
  it("the next press of Play tries again", async () => {
    let press = async (_: object) => {};
    const unlock = vi.fn().mockRejectedValueOnce(new Error("not allowed"));
    const start = vi.fn(async () => {});
    const scope: Record<string, any> = {
      opening: null,
      inputSelect: { value: "mic" },
      yours: () => [0],
      useInput: async () => {},
      playButton: {
        addEventListener: (_: string, then: typeof press) => (press = then),
      },
      lab: {
        clock: { running: false, start },
        mic: { active: false, stop: () => {} },
        sound: { unlock },
      },
    };
    runScript(
      cutScript("polyrhythm-trainer.html", "playButton.addEventListener("),
      scope,
    );
    const event = { stopPropagation: () => {} };
    await press(event);
    expect(start).not.toHaveBeenCalled();
    await press(event);
    expect(start).toHaveBeenCalledOnce();
  });
});

describe("Polyrhythm Trainer: the microphone", () => {
  const FILE = "polyrhythm-trainer.html";
  it("Play, off and Play again while the browser asks: the last press counts, still by microphone", async () => {
    let press = async (_: object) => {};
    const waiting: { allow: () => void; refuse: (error: Error) => void }[] = [];
    const start = vi.fn(async () => {});
    const error = { textContent: "" };
    const mic = {
      active: false,
      start: () =>
        new Promise<void>((allow, refuse) => waiting.push({ allow, refuse })),
      stop: () => {},
    };
    const scope: Record<string, any> = {
      ...{ opening: null, asks: 0, READY: "" },
      inputSelect: { value: "mic" },
      showPads: () => {},
      yours: () => ["b"],
      $: (id: string) => (id === "error" ? error : {}),
      playButton: {
        addEventListener: (_: string, then: typeof press) => (press = then),
      },
      lab: {
        ...{ mic, clock: { running: false, start } },
        sound: { unlock: async () => {} },
      },
    };
    runScript(
      `${cutScript(FILE, "async function useInput() {")} ${cutScript(FILE, "playButton.addEventListener(")}`,
      scope,
    );
    const event = { stopPropagation: () => {} };
    const settle = () => new Promise((then) => setTimeout(then));
    const first = press(event);
    await settle();
    await press(event);
    const third = press(event);
    await settle();
    waiting[0]!.refuse(new Error("Listening was stopped."));
    await first;
    expect(start).not.toHaveBeenCalled();
    waiting[1]!.allow();
    await third;
    expect(start).toHaveBeenCalledOnce();
    expect([scope.inputSelect.value, error.textContent]).toEqual(["mic", ""]);
  });

  it("going off stops the run and says so, but only a run it was listening to", () => {
    const off = (over: Record<string, unknown> = {}, on = false) => {
      let changed = (_: boolean) => {};
      const stop = vi.fn();
      const error = { textContent: "" };
      runScript(cutScript(FILE, "lab.mic.onChange("), {
        inputSelect: { value: "mic" },
        yours: () => ["b"],
        $: () => error,
        lab: {
          clock: { running: true, stop },
          mic: { onChange: (then: typeof changed) => (changed = then) },
        },
        ...over,
      });
      changed(on);
      return [stop.mock.calls.length, error.textContent !== ""];
    };
    expect(off()).toEqual([1, true]);
    expect(off({}, true)).toEqual([0, false]);
    expect(off({ inputSelect: { value: "tap" } })).toEqual([0, false]);
    expect(off({ yours: () => [] })).toEqual([0, false]);
  });
});

it("Polyrhythm Trainer: the summary names what every cycle had in common", () => {
  const summary = (...drilled: [string, string, number?][]) => {
    const result = vi.fn();
    runScript(
      `${cutScript("polyrhythm-trainer.html", "function summarise(")} summarise(80);`,
      {
        $: () => ({}),
        scores: drilled.map(() => 92),
        drilled: drilled.map(([ratio, voices, bpm = 80]) => ({
          ...{ ratio, voices, bpm },
        })),
        lab: { result },
      },
    );
    return result.mock.lastCall![0].summary;
  };
  expect(summary(["3:2", "b"])).toBe(
    "3:2 polyrhythm, low voice: 1 cycle, average 92 at 80 BPM",
  );
  expect(summary(["3:2", "b"], ["4:3", "b"])).toBe(
    "3:2, 4:3 polyrhythms, low voice: 2 cycles, average 92 at 80 BPM",
  );
  expect(summary(["3:2", "b"], ["3:2", "ab"])).toBe(
    "3:2 polyrhythm: 2 cycles, average 92 at 80 BPM",
  );
  expect(summary(["3:2", "b", 92], ["3:2", "b", 80])).toBe(
    "3:2 polyrhythm, low voice: 2 cycles, average 92 at 80 to 92 BPM",
  );
});

it("Polyrhythm Trainer: choosing You play puts the focus where Space works", () => {
  const focused = (running: boolean) => {
    let where = "";
    const focusable = (name: string) => ({ focus: () => (where = name) });
    runScript(
      `${cutScript("polyrhythm-trainer.html", "function inputChanged() {")} inputChanged();`,
      {
        yours: () => ["b"],
        inputSelect: { value: "tap" },
        $: focusable,
        playButton: { querySelector: () => focusable("play") },
        lab: standIn({ clock: { running } }),
      },
    );
    return where;
  };
  expect(focused(false)).toBe("play"); // stopped, a pad does nothing with Space
  expect(focused(true)).toBe("pad-b");
});

it("Polyrhythm Trainer: with both voices yours, Space taps the pad that has the focus", () => {
  const tap = vi.fn();
  let key: (event: object) => void = () => {};
  runScript(
    cutScript("polyrhythm-trainer.html", 'document.addEventListener("keydown"'),
    {
      document: { addEventListener: (_: string, fn: typeof key) => (key = fn) },
      inputSelect: { value: "tap" },
      yours: () => ["a", "b"],
      lab: { clock: { running: true } },
      tap,
    },
  );
  const space = (id: string) => {
    const preventDefault = vi.fn();
    key({ code: "Space", target: { id }, preventDefault });
    return preventDefault.mock.calls.length;
  };
  expect(space("pad-b")).toBe(1);
  expect(tap).toHaveBeenLastCalledWith(undefined, "b");
  expect(space("root")).toBe(0);
  expect(tap).toHaveBeenCalledTimes(1);
});
