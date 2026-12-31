import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { parseToolFile } from "../packages/protocol/src/index";
import type { Mic } from "../packages/sdk/src/input/mic";
import { createReading } from "../packages/sdk/src/reading/index";
import { cutScript, runScript } from "./cut-script";

/**
 * Play It as Written's Wait for me (Wait-Mode Play-Along until 11 December 2026): its microphone maths, run
 * from the template itself. The block between `mic-math:start` and `mic-math:end` is pure (no `lab`, no
 * DOM), so it runs here as is.
 */
const source = readFileSync(
  new URL("./sight-reading-listen.html", import.meta.url),
  "utf8",
);
const block = /\/\* mic-math:start \*\/([\s\S]*?)\/\* mic-math:end \*\//.exec(
  source,
)![1]!;

interface Sounding {
  pitches: number[];
  start: number;
  end: number;
}
interface MicMath {
  judgeHeard(pitch: number, pitches: number[]): "right" | "octave" | "wrong";
  isBleed(
    note: { time: number; pitch: number },
    sounding: Sounding[],
    expected: number[],
    attack: number,
  ): boolean;
  bleedOnset(time: number, sounding: Sounding[]): boolean;
  prune(sounding: Sounding[], now: number): Sounding[];
  nearestStep(time: number, times: number[], window: number): number | null;
  heardAs(pitch: number, pitches: number[]): number;
  spread(offsets: number[]): number;
}
const math = new Function(
  `${block}; return { judgeHeard, isBleed, bleedOnset, prune, nearestStep, heardAs, spread };`,
)() as MicMath;

const C4 = 60,
  E4 = 64,
  G4 = 67;

describe("the manifest", () => {
  it("listens by microphone by default, MIDI and the keys on screen still there", () => {
    const { manifest } = parseToolFile(source);
    expect(manifest.permissions).toEqual(["microphone", "midi"]);
    const input = manifest.settings!.find((s) => s.key === "input")!;
    expect(input.default).toBe("mic");
    // Shared with Tunes. In Wait for me the keys on screen always count, so "keys" there is a MIDI keyboard.
    expect(
      (input as { options: { value: string }[] }).options.map((o) => o.value),
    ).toEqual(["mic", "midi", "keys"]);
    expect(source).toContain(
      `if (start.input === "keys") start.input = "midi";`,
    );
    expect(manifest.instructions).toMatch(/headphones/i);
    expect(manifest.instructions).toMatch(/one note at a time/);
  });
});

describe("judgeHeard", () => {
  it("takes any note of a chord, slightly out of tune too", () => {
    expect(math.judgeHeard(64.3, [C4, E4, G4])).toBe("right");
    expect(math.judgeHeard(59.6, [C4, E4, G4])).toBe("right");
    expect(math.judgeHeard(C4, [C4])).toBe("right");
  });
  it("tells another octave from a wrong note", () => {
    expect(math.judgeHeard(C4 + 12, [C4])).toBe("octave");
    expect(math.judgeHeard(G4 - 24, [C4, E4, G4])).toBe("octave");
    expect(math.judgeHeard(61, [C4])).toBe("wrong");
    expect(math.judgeHeard(60.6, [C4])).toBe("wrong");
  });
});

describe("heardAs (in time)", () => {
  it("counts any note of the step as its top note", () => {
    expect(math.heardAs(C4, [C4, E4, G4])).toBe(G4);
    expect(math.heardAs(E4 - 12, [C4, E4, G4])).toBe(G4);
  });
  it("keeps a wrong note, and counts another octave", () => {
    expect(math.heardAs(62.2, [C4, E4])).toBe(62);
    expect(math.heardAs(C4 + 12, [C4])).toBe(C4);
  });
});

describe("isBleed: the tool's own notes through the speaker", () => {
  // The other hand plays C3 + G3 from 10.0 s to 11.0 s.
  const sounding = [{ pitches: [48, 55], start: 10, end: 11 }];

  it("ignores a note of the same name the tool is sounding that the player isn't asked for", () => {
    expect(math.isBleed({ time: 10.02, pitch: 55 }, sounding, [E4], 0)).toBe(
      true,
    );
    // Picked up an octave up (a harmonic): still the tool.
    expect(math.isBleed({ time: 10.4, pitch: 67 }, sounding, [E4], 0)).toBe(
      true,
    );
    // Ringing on a little after it ends.
    expect(math.isBleed({ time: 11.2, pitch: 48 }, sounding, [E4], 0)).toBe(
      true,
    );
  });
  it("lets through the player's note: another name, or the same name long after the tool's attack", () => {
    expect(math.isBleed({ time: 10.02, pitch: E4 }, sounding, [E4], 0.12)).toBe(
      false,
    );
    expect(math.isBleed({ time: 10.5, pitch: G4 }, sounding, [G4], 0.12)).toBe(
      false,
    );
    // In time the hands often share a note at the same moment: it counts as the player's.
    expect(math.isBleed({ time: 10.01, pitch: G4 }, sounding, [G4], 0)).toBe(
      false,
    );
  });
  it("in wait mode, takes the tool's attack on the wanted note for the tool", () => {
    expect(math.isBleed({ time: 10.03, pitch: G4 }, sounding, [G4], 0.12)).toBe(
      true,
    );
  });
  it("forgets the tool's notes once they're over", () => {
    expect(math.isBleed({ time: 12, pitch: 55 }, sounding, [E4], 0)).toBe(
      false,
    );
    expect(math.prune(sounding, 11.5)).toHaveLength(1);
    expect(math.prune(sounding, 12.5)).toHaveLength(0);
  });
  it("knows the tool's attacks, for the note tracker", () => {
    expect(math.bleedOnset(10.03, sounding)).toBe(true);
    expect(math.bleedOnset(10.2, sounding)).toBe(false);
  });
});

describe("nearestStep", () => {
  const times = [1, 1.5, 2, 3];
  it("finds the nearest step within the window", () => {
    expect(math.nearestStep(1.6, times, 0.2)).toBe(1);
    expect(math.nearestStep(2.9, times, 0.2)).toBe(3);
  });
  it("finds none outside it", () => {
    expect(math.nearestStep(2.5, times, 0.2)).toBeNull();
    expect(math.nearestStep(5, times, 0.2)).toBeNull();
  });
});

describe("spread", () => {
  it("is the standard deviation of the offsets", () => {
    expect(math.spread([10, -10, 10, -10])).toBe(12);
    expect(math.spread([30, 30, 30])).toBe(0);
    expect(math.spread([5])).toBe(0);
    expect(math.spread([])).toBe(0);
  });
});

describe("starting, stopping and leaving", () => {
  const cut = (...heads: string[]) =>
    heads
      .map((head) =>
        cutScript("sight-reading-listen.html", head, "function waitMode("),
      )
      .join("\n");

  it("stops Hear it first, so the microphone doesn't take its notes for the musician's", async () => {
    for (const press of ["start", "resume"]) {
      const calls: string[] = [];
      await runScript(
        `${cut("async function start(", "async function resume(", "function quietHearing(")} return ${press}();`,
        {
          hearing: true,
          stopHearing: () => calls.push("hearing stopped"),
          connected: async () => (calls.push("listening"), false),
          lab: {
            clock: { running: false },
            sound: { stopAll: () => calls.push("silence") },
          },
        },
      );
      expect(calls).toEqual(["hearing stopped", "silence", "listening"]);
    }
  });

  it("doesn't score a run that was stopped and started again", () => {
    vi.useFakeTimers();
    let scored = 0;
    const scoring = setTimeout(() => scored++, 100);
    runScript(`${cut("function stopAll(")} stopAll();`, { scoring });
    vi.runAllTimers();
    vi.useRealTimers();
    expect(scored).toBe(0);
  });

  it("ends the passage in time in 6/8: an eighth is half a beat of the tempo", () => {
    expect(source.replace(/\s+/g, " ")).toContain(
      "time + (passageBeats() * (4 / lab.clock.meter.unit) * 60) / bpm;",
    );
  });

  it("times the notes by the score's own beat: in 6/8 a dotted quarter", () => {
    let onBeat: (event: object) => void = () => {};
    const notes = [0, 1 / 3, 1].map((beat) => ({
      beat,
      beats: 1 / 3,
      measure: 0,
      pitches: [60],
    }));
    const rh = { notes, beatSeconds: (bpm: number) => (60 / bpm) * 1.5 };
    const scope: Record<string, any> = {
      ...{
        rh,
        scoreFor: () => rh,
        expected: [],
        refs: [],
        stepTimes: [],
        clicks: [],
        accompaniment: [],
      },
      ...{
        micInput: () => false,
        passageBeats: () => 6,
        passageEnd: 0,
        reachedEnd: false,
      },
      ...{
        checks: { accompany: { checked: false } },
        select: { passage: { value: "excerpt" } },
      },
      steps: notes.map((note, index) => ({
        beat: note.beat,
        pitches: [60],
        refs: [{ hand: "right", index, beats: 1 / 3 }],
      })),
      lab: {
        clock: {
          meter: { beats: 6, unit: 8 },
          onBeat: (then: typeof onBeat) => (onBeat = then),
        },
      },
    };
    const script = source.slice(source.indexOf("// ---- Play in time"));
    const from = script.indexOf("lab.clock.onBeat(");
    runScript(
      script.slice(from, script.indexOf("{ duringCountIn: true },", from) + 40),
      scope,
    );
    onBeat({
      time: 10,
      bar: 0,
      beat: 0,
      bpm: 60,
      countingIn: false,
      ui: () => {},
    });
    expect(scope.stepTimes).toEqual([10, 10.5, 11.5]);
    expect(scope.expected.map((e: { duration: number }) => e.duration)).toEqual(
      [0.5, 0.5, 0.5],
    );
    expect(scope.passageEnd).toBe(13);
  });

  it("plays the other hand by the score's own beat while it waits, as in time", () => {
    const played: number[][] = [];
    runScript(
      `${cut("function playAccompaniment(")} playAccompaniment(0, 2);`,
      {
        checks: { accompany: { checked: true } },
        select: { passage: { value: "jig" } },
        accompaniment: [0, 1].map((beat) => ({
          beat,
          beats: 1,
          pitches: [48],
        })),
        // 6/8 at 60: a beat is a dotted quarter.
        rh: { beatSeconds: (bpm: number) => (60 / bpm) * 1.5 },
        sounds: () => {},
        lab: {
          clock: { bpm: 60 },
          sound: {
            pressTime: () => 10,
            notes: (_: number[], seconds: number, at: number) =>
              played.push([at, seconds]),
          },
        },
      },
    );
    expect(played[0]![1]).toBe(1.5);
    expect(played[1]![0]! - played[0]![0]!).toBeCloseTo(1.5, 6);
  });

  it("counts each bar of an imported passage at its own length", () => {
    const beats = (passage: string, lengths: number[], meter: object) =>
      runScript(`${cut("function passageBeats(")} return passageBeats();`, {
        select: { passage: { value: passage } },
        measures: lengths.length,
        lab: {
          clock: { meter },
          excerpt: { measures: lengths.map((length) => ({ length })) },
        },
      });
    expect(beats("excerpt", [4, 3, 3], { beats: 4, unit: 4 })).toBe(10);
    expect(beats("excerpt", [3, 3], { beats: 6, unit: 8 })).toBe(12);
    expect(beats("steps", [4, 4], { beats: 4, unit: 4 })).toBe(8);
  });

  it("drops a microphone the browser allowed after the start was called off", async () => {
    const scope: Record<string, any> = {
      asked: 1,
      micInput: () => true,
      judged: { clear: vi.fn() },
      lab: { mic: { start: async () => void (scope.asked = 2) } },
    };
    await runScript(
      `${cut("async function connectInput(")} return connectInput(1);`,
      scope,
    );
    expect(scope.judged.clear).not.toHaveBeenCalled();
  });

  it("keeps a best for each imported passage", () => {
    const key = (passage: string, title: string) =>
      runScript(`${cut("const passageKey =")} return passageKey();`, {
        select: {
          passage: { value: passage },
          hand: { value: "right" },
          mode: { value: "wait" },
        },
        lab: { excerpt: { title } },
      });
    expect(key("excerpt", "Minuet")).not.toBe(key("excerpt", "Gavotte"));
    expect(key("steps", "Minuet")).toBe("steps:right:wait");
  });

  it("opens another imported passage at its own tempo", async () => {
    const opened = async (title: string) => {
      const load = vi.fn();
      const field = { value: "excerpt", options: [] };
      runScript(`${cut("lab.load().then(")}`, {
        lab: {
          excerpt: { title },
          settings: { preset: false, values: { bpm: 70 } },
          load: async () => ({ passage: "excerpt", title: "Minuet", bpm: 55 }),
        },
        select: { passage: field },
        checks: {},
        load,
      });
      await vi.waitFor(() => expect(load).toHaveBeenCalled());
      return load.mock.calls[0]![0];
    };
    expect(await opened("Minuet")).toBe(55);
    expect(await opened("Gavotte")).toBeUndefined();
  });
});

describe("Play in time: the tempo changed during a run", () => {
  const FILE = "sight-reading-listen.html";
  /** Presses + while the run is at `state`; answers what the page says and whether the run ended. */
  const faster = (state: Record<string, unknown>) => {
    let changed = () => {};
    const phase = { textContent: "Bar 2 of 8" };
    const scope: Record<string, any> = {
      listening: true,
      reachedEnd: false,
      runBpm: 70,
      ...state,
      stopAll: vi.fn(),
      $: () => phase,
      lab: {
        clock: {
          running: true,
          bpm: 71,
          speed: 1,
          on: (_: string, then: () => void) => (changed = then),
        },
      },
    };
    runScript(cutScript(FILE, 'lab.clock.on("tempo"'), scope);
    changed();
    return { stopped: scope.stopAll.mock.calls.length > 0, phase };
  };

  it("ends the run unscored, as its notes were timed at the old tempo", () => {
    const { stopped, phase } = faster({});
    expect(stopped).toBe(true);
    expect(phase.textContent).toBe("New tempo, so this run isn't scored.");
  });

  it("goes on in the count-in, on the last beat, and when the tempo is the run's own", () => {
    expect(faster({ listening: false }).stopped).toBe(false);
    expect(faster({ reachedEnd: true }).stopped).toBe(false);
    expect(faster({ runBpm: 71 }).stopped).toBe(false);
  });
});

describe("Wait for me: the score drawn again", () => {
  it("starts over for new music, not for another width", () => {
    const FILE = "sight-reading-listen.html";
    const draw: Record<string, () => void> = {};
    const score = (name: string) => ({
      addEventListener: (_: string, then: () => void) => (draw[name] = then),
    });
    const [rh, lh] = [score("rh"), score("lh")];
    const reset = vi.fn();
    const scope: Record<string, any> = {
      ...{ rh, lh, reset, paused: false },
      undrawn: new Set([rh, lh]), // as load() leaves it
    };
    runScript(
      cutScript(FILE, "for (const score of [rh, lh])", "once they're drawn"),
      scope,
    );
    draw.rh!();
    draw.lh!();
    expect(reset).toHaveBeenCalledTimes(2);
    // The phone turned: the same music, and the result stays.
    draw.rh!();
    draw.lh!();
    expect(reset).toHaveBeenCalledTimes(2);
  });
});

describe("Wait for me: a note played again while the tool's left hand answers the last one", () => {
  const perBeat = 60 / 70;
  // Ode to Joy's third line from its second bar's end: the left hand's C3 + G3 answers the first C4.
  const steps = [62, 60, 60, 62, 64].map((midi) => ({ pitches: [midi] }));
  const LEFT_AT = 1; // the step the left hand comes in with

  /** How many steps a player gets through, one try each, with speakers that sound `delay` seconds late. */
  function played(delay: number, apart: number) {
    let now = 10; // what the audio clock says; what is heard is `delay` behind it
    let index = 0;
    const hear = {
      pitch: (_: object) => {},
      onset: (_: object) => {},
      any: () => {},
    };
    const reading = createReading({
      onPitch: (cb: typeof hear.pitch) => ((hear.pitch = cb), () => {}),
      onOnset: (cb: typeof hear.onset) => ((hear.onset = cb), () => {}),
    } as unknown as Mic);
    const tool = runScript(
      `${block}
       let sounding = [], clicks = [], micFrom = 0;
       ${cutScript("sight-reading-listen.html", "const judged = new Set()")}
       ${cutScript("sight-reading-listen.html", "const listener = lab.reading.listen(", "let micRefused")}
       ${cutScript("sight-reading-listen.html", "function sounds(")}
       ${cutScript("sight-reading-listen.html", "function playAccompaniment(")}
       ${cutScript("sight-reading-listen.html", "const partShift =")}
       ${cutScript("sight-reading-listen.html", "function heard(note) {")}
       ${cutScript("sight-reading-listen.html", "lab.mic.onPitch(", "let micRefused")}
       return { play: playAccompaniment };`,
      {
        struck: new Set(),
        lab: {
          reading,
          excerpt: {},
          clock: { bpm: 70, now: () => now + 0.1 }, // Tone's look-ahead
          sound: { notes: () => {}, pressTime: () => now + 0.005 },
          mic: { onPitch: (cb: () => void) => (hear.any = cb) },
        },
        rh: { beatSeconds: () => perBeat },
        checks: { accompany: { checked: true } },
        select: { passage: { value: "ode" } },
        accompaniment: [{ beat: LEFT_AT, beats: 2, pitches: [48, 55] }],
        micInput: () => true,
        running: true,
        listening: false,
        steps,
        got: new Set(),
        get index() {
          return Math.min(index, steps.length - 1);
        },
        advance() {
          tool.play(index, index + 1);
          index += 1;
        },
        wrongNote: () => {},
      },
    ) as { play(from: number, to: number): void };
    for (const { pitches } of steps) {
      const start = now;
      hear.onset({ time: now - delay, level: 0.5 });
      for (let i = 0; i < 8; i++, now += 0.025) {
        hear.pitch({ midi: pitches[0], cents: 0, time: now - delay });
        hear.any();
      }
      now = start + apart;
    }
    return index;
  }

  it("counts, whatever the speakers' delay", () => {
    for (const delay of [0, 0.02, 0.04, 0.06])
      expect(played(delay, 0.29), `${delay} s late`).toBe(steps.length);
  });
});
