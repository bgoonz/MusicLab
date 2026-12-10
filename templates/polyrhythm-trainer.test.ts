import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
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
type Heard =
  | { kind: "clap"; voices: Voice[]; offset: number }
  | { kind: "echo"; learn: number | null }
  | { kind: "other"; voice: Voice }
  | { kind: "extra" };
interface ClapMath {
  groupHits(hits: Hit[]): Group[];
  hitWindow(groups: Group[], i: number): number;
  nearestGroup(groups: Group[], time: number): number;
  nearSound(sounds: number[], time: number): boolean;
  judgeClap(
    onset: { time: number; level: number },
    context: {
      groups: Group[];
      sounds: number[];
      mine: Voice[];
      echo: number | null;
    },
  ): Heard;
  learnEcho(echo: number | null, level: number): number;
}
const math = new Function(
  `${block}; return { groupHits, hitWindow, nearestGroup, nearSound, judgeClap, learnEcho };`,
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
  const sounds: number[] = Array.from(
    { length: b },
    (_, k) => 0.5 + k * beat,
  ); // count-in clicks
  const speakerNotes: { time: number; hz: number; level: number }[] =
    sounds.map((time) => ({ time, hz: 1500, level: (run.speaker ?? 0) * 0.6 }));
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
          sounds.push(time);
          speakerNotes.push({
            time: time + (run.latency ?? 0),
            hz: PITCH_HZ[voice],
            level: (run.speaker ?? 0) * (yours ? 0.3 : 1),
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
    claps: plan.claps,
    noise: run.noise ?? 0,
    bleed: run.speaker ? speakerNotes : [],
    seed: (run.seed ?? 3) + 11,
  });
  const onsets = detectAll(new OnsetDetector({ sampleRate: RATE }), audio, RATE);

  // The template's onOnset, with the hits it knows at each moment (this cycle, the one before and the next).
  const played: Record<Voice, number[]> = { a: [], b: [] };
  let echo: number | null = null;
  const kinds: Heard["kind"][] = [];
  for (const onset of onsets) {
    const cycle = Math.floor((onset.time - start + 0.2) / length);
    const known = hits.filter(
      (hit) => hit.pass >= cycle - 1 && hit.pass <= cycle + 1,
    );
    const heard = math.judgeClap(onset, {
      groups: math.groupHits(known),
      sounds: sounds.filter((at) => at < onset.time + 0.2),
      mine: run.mine,
      echo,
    });
    kinds.push(heard.kind);
    if (heard.kind === "echo") {
      if (heard.learn !== null) echo = math.learnEcho(echo, heard.learn);
      continue;
    }
    if (onset.time < start - 0.2 || onset.time < start + length - 0.2)
      continue; // count-in and the listening cycle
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
  return { results, intended, plannedExtras, kinds, expected, plan };
}

describe("Polyrhythm Trainer manifest", () => {
  it("offers the microphone for clapping, with its permission", () => {
    const { manifest } = parseToolFile(source);
    expect(manifest.version).toBe(4);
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
    ).toEqual({ kind: "clap", voices: ["b"], offset: expect.closeTo(0.02) });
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

  it("ignores the tool's own notes through the speaker, but not a louder clap with them", () => {
    const groups = math.groupHits([hit("a", 1), hit("b", 1), hit("a", 1.667)]);
    const sounds = [1, 1.667];
    // The high voice's note comes back (late, on a device whose timing isn't measured): learned.
    expect(
      math.judgeClap(
        { time: 1.72, level: 0.1 },
        { groups, sounds, mine: ["b"], echo: null },
      ),
    ).toEqual({ kind: "echo", learn: 0.1 });
    // On the shared downbeat: the speaker's note alone isn't your clap…
    expect(
      math.judgeClap(
        { time: 1.01, level: 0.12 },
        { groups, sounds, mine: ["b"], echo: 0.1 },
      ),
    ).toEqual({ kind: "echo", learn: null });
    // …but a clap over it is.
    expect(
      math.judgeClap(
        { time: 1.01, level: 0.3 },
        { groups, sounds, mine: ["b"], echo: 0.1 },
      ),
    ).toMatchObject({ kind: "clap", voices: ["b"] });
    // A clap well above the speaker on the other voice's note is the player's, on the wrong voice.
    expect(
      math.judgeClap(
        { time: 1.67, level: 0.3 },
        { groups, sounds, mine: ["b"], echo: 0.1 },
      ),
    ).toEqual({ kind: "other", voice: "a" });
    expect(math.learnEcho(0.1, 0.2)).toBeCloseTo(0.13);
  });
});

describe("clapping into the microphone, from audio to score", () => {
  const cases: [string, Run][] = [
    ["3:2 low voice at 60, quiet room", { ratio: [3, 2], bpm: 60, mine: ["b"] }],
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
      for (const seed of [3, 4, 5]) {
        const { results, intended, plannedExtras } = simulate({ ...run, seed });
        let extras = 0;
        for (const voice of run.mine) {
          const result = results[voice];
          // Every clap made is found and matched to its note, nothing of the speaker's counts.
          expect(result.matched, `${voice}, seed ${seed}`).toBe(intended[voice]);
          extras += result.extra;
          for (const note of result.results)
            if (note.offsetMs !== null)
              expect(Math.abs(note.offsetMs)).toBeLessThan(
                ((run.jitter ?? 0.012) * 4 + 0.005) * 1000,
              );
        }
        expect(extras, `extras, seed ${seed}`).toBe(plannedExtras);
      }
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
