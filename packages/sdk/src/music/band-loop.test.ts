import { Note } from "tonal";
import { describe, expect, it } from "vitest";
import type { BeatInfo, Clock } from "../timing/clock";
import type { RangeOptions } from "../timing/position";
import type { Sound } from "../sound/sound";
import { clipBar } from "./arrange";
import { createBand, type BandOptions, type Parts } from "./parts";
import type { Pattern } from "./patterns";

interface Heard {
  part: string;
  time: number;
  seconds: number;
  notes: number[];
  accent?: boolean;
}

/** A band on a clock with a loop: one beat a second in 4/4. */
function rig(range: RangeOptions | null = null) {
  let handle: ((info: BeatInfo) => void) | null = null;
  const stops: (() => void)[] = [];
  const played: Heard[] = [];
  const effects: Record<string, unknown>[] = [];
  const off = { eq: null, reverb: 0, delay: null, drive: 0 };
  const clock = {
    meter: { beats: 4, unit: 4 },
    meterAt: () => ({ beats: 4, unit: 4 }),
    range,
    onBeat: (fn: typeof handle) => ((handle = fn), () => {}),
    on: (event: string, fn: () => void) => {
      if (event === "stop") stops.push(fn);
      return () => {};
    },
  };
  const midi = (n: number | string) =>
    typeof n === "number" ? n : Note.midi(n)!;
  const part = (name: string) => ({
    play: (
      pattern: Pattern,
      time: number,
      bpm: number,
      { chord = "" }: { chord?: string } = {},
    ) => {
      for (const e of pattern.at(time, bpm))
        played.push({
          part: name,
          time: e.time,
          seconds: e.duration,
          notes: chord ? [Note.midi(`${chord[0]}3`)!] : [],
        });
    },
    note: (n: number | string, seconds: number, time: number) =>
      played.push({ part: name, time, seconds, notes: [midi(n)] }),
    notes: (n: number[], seconds: number, time: number) =>
      played.push({ part: name, time, seconds, notes: n }),
    drum: (_: string, time: number) =>
      played.push({ part: name, time, seconds: 0, notes: [] }),
    click: (time: number, { accent }: { accent?: boolean }) =>
      played.push({ part: name, time, seconds: 0, notes: [], accent }),
    effects: () => off,
  });
  const band = createBand(
    clock as unknown as Clock,
    { create: part } as unknown as Parts,
    {
      load: async () => {},
      effects: (bus: string, settings?: Record<string, unknown>) => {
        if (settings) effects.push({ bus, ...settings });
        return off;
      },
    } as unknown as Sound,
  );
  let time = 0;
  /** Play from one beat of the tune (counted from 0) to just before another. */
  const play = (from: number, to: number, pass = 0) => {
    const began = time;
    for (let at = from; at < to; at++, time++)
      handle!({
        time,
        bar: Math.floor(at / 4),
        beat: at % 4,
        step: at % 4,
        tick: 0,
        bpm: 60,
        writtenBpm: 60,
        countingIn: false,
        isDownbeat: at % 4 === 0,
        pass,
        passStart: at === from,
        done: false,
        meter: { beats: 4, unit: 4 },
        onBeat: true,
        ui: () => {},
      } as unknown as BeatInfo);
    return began;
  };
  const stop = () => stops.forEach((fn) => fn());
  return { band, clock, played, effects, play, stop };
}

/** Chords that often come in ahead of the bar line. */
const pushing: BandOptions = {
  style: "pop",
  comping: "anticipation",
  instrument: "piano",
  groove: "off",
  bass: false,
};
const pcs = (notes: number[]) => new Set(notes.map((n) => n % 12));
/** The last thing a part played before a time. */
const lastBefore = (played: Heard[], part: string, time: number) =>
  played
    .filter((n) => n.part === part && n.time < time - 0.05)
    .sort((a, b) => a.time - b.time)
    .at(-1)!;

const walking: BandOptions = {
  bass: "walking",
  comping: "off",
  groove: "off",
  feel: "strict",
};
/** A walking bass's last note leads by a half or whole step (or a fifth) into the next root. */
const leadsInto = (note: Heard, root: string) => {
  const up = (Note.chroma(root)! - (note.notes[0]! % 12) + 12) % 12;
  return [1, 2, 5, 7, 10, 11].includes(up);
};

describe("the band looks ahead inside the loop", () => {
  it("leads from a loop's last bar into its first, not into the bar after it", () => {
    // Bars 0–1 loop: C then G. After G comes C again, not F# (bar 2).
    const chart = "| C | G | F# | B |";
    const looped = rig({ from: 0, bars: 2 });
    looped.band({ ...walking, chart });
    looped.play(0, 8);
    const same = rig();
    same.band({ ...walking, chart: "| C | G |" });
    same.play(0, 8);
    const bass = (r: typeof same) =>
      r.played.filter((n) => n.part === "bass").map((n) => n.notes[0]);
    expect(bass(looped)).toEqual(bass(same));
    const straight = rig();
    straight.band({ ...walking, chart });
    straight.play(0, 8);
    expect(bass(looped)).not.toEqual(bass(straight));
  });

  it("pushes the chord the loop comes back to, and none after its last pass", () => {
    const late = (repeat?: number) => {
      const chords: Set<number>[] = [];
      for (let from = 0; from < 60; from += 2) {
        const { band, played, play } = rig({ from, bars: 2, repeat });
        // Even bars C, odd bars G; what follows each loop in the chart is F#.
        const chart = Array.from({ length: 64 }, (_, i) =>
          i >= from + 2 ? "F#" : i % 2 ? "G" : "C",
        );
        band({ chart: `| ${chart.join(" | ")} |`, ...pushing });
        play(from * 4, from * 4 + 8);
        for (const chord of played)
          if (chord.part === "chords" && chord.time > 7.3)
            chords.push(pcs(chord.notes));
      }
      return chords;
    };
    const has = (list: Set<number>[], pc: number) =>
      list.some((notes) => notes.has(pc));
    expect(has(late(), 0)).toBe(true); // C, the loop's first bar
    expect(has(late(), 6)).toBe(false); // F#
    expect(has(late(1), 0)).toBe(false);
    expect(has(late(1), 6)).toBe(false);
  });

  it("leads into the chart the tool says comes next", () => {
    const { band, played, play } = rig();
    const handle = band({ ...walking, chart: "| C | C |" });
    handle.set({ nextChart: "| Gb | Gb |" });
    play(0, 8);
    // What plays now is untouched.
    expect(played.find((n) => n.part === "bass")!.notes[0]! % 12).toBe(0);
    const own = rig();
    own.band({ ...walking, chart: "| C | C | Gb | Gb |" });
    own.play(0, 8);
    expect(lastBefore(played, "bass", 8).notes).toEqual(
      lastBefore(own.played, "bass", 8).notes,
    );
    expect(leadsInto(lastBefore(played, "bass", 8), "Gb")).toBe(true);
  });
});

/** Whether G (the chord with a B in it) was struck between two times. */
const struckG = (played: Heard[], from: number, to: number) =>
  played.some(
    (n) =>
      n.part === "chords" &&
      n.time > from &&
      n.time < to &&
      pcs(n.notes).has(11),
  );

describe("a chord pushed into a bar that isn't played", () => {
  const chart = `| ${Array.from({ length: 60 }, (_, i) => (i % 2 ? "G" : "C")).join(" | ")} |`;
  it.each(["a jump", "a pause"])("leaves %s its downbeat", (how) => {
    let pushed = 0;
    let struck = 0;
    for (let bar = 0; bar < 58; bar += 2) {
      const { band, played, play, stop } = rig();
      band({ chart, ...pushing });
      play(bar * 4, bar * 4 + 4); // C, sometimes with the next bar's G at its end
      if (!struckG(played, 3.3, 4)) continue;
      pushed++;
      if (how === "a pause") stop();
      // G, played on its own. Play pressed after a pause goes on in the same pass; a jump starts over.
      const from = play(bar * 4 + 4, bar * 4 + 8, how === "a pause" ? 1 : 0);
      if (struckG(played, from - 0.1, from + 0.1)) struck++;
    }
    expect(pushed).toBeGreaterThan(3);
    expect(struck).toBeGreaterThan(0);
  });

  it("isn't left out of a bar whose chord changed meanwhile", () => {
    let struck = 0;
    for (let bar = 0; bar < 58; bar += 2) {
      const { band, played, play } = rig();
      const handle = band({ chart, ...pushing });
      play(bar * 4, bar * 4 + 4);
      const pushedG = struckG(played, 3.3, 4);
      handle.set({ chart: chart.replaceAll("G", "Ab") });
      const from = play(bar * 4 + 4, bar * 4 + 8, 1);
      if (
        pushedG &&
        played.some(
          (n) =>
            n.part === "chords" &&
            Math.abs(n.time - from) < 0.1 &&
            pcs(n.notes).has(8),
        )
      )
        struck++;
    }
    expect(struck).toBeGreaterThan(0);
  });
});

describe("a loop that starts or ends inside a bar", () => {
  it.each(["human", "strict"] as const)(
    "%s: plays from its first beat to its last",
    (feel) => {
      const { band, played, play } = rig({
        from: { bar: 0, beat: 2 },
        beats: 4,
      });
      band({
        chart: "| C | F |",
        style: "rock",
        feel,
        click: true,
        humanize: 0,
      });
      play(2, 6);
      for (const part of ["chords", "bass", "drums"]) {
        const own = played.filter((n) => n.part === part);
        // It comes in with the loop, not at the next bar line.
        expect(Math.min(...own.map((n) => n.time)), part).toBeLessThan(0.2);
        expect(Math.max(...own.map((n) => n.time)), part).toBeLessThan(4);
        expect(
          Math.max(...own.map((n) => n.time + n.seconds)),
          part,
        ).toBeLessThan(4.2);
      }
      const accents = played.filter((n) => n.part === "click" && n.accent);
      expect(accents.map((n) => n.time)).toEqual([2]);
    },
  );

  it("strikes a chord already sounding where the loop starts, for what is left of it", () => {
    const held = [
      {
        role: "comp" as const,
        beat: 0,
        duration: 4,
        velocity: 0.5,
        midis: [60],
      },
      {
        role: "drums" as const,
        beat: 1,
        duration: 0,
        velocity: 0.5,
        drum: "kick",
      },
    ];
    const clipped = clipBar(held as never, 2, Infinity);
    expect(clipped).toEqual([{ ...held[0], beat: 2, duration: 2 }]);
    expect(clipBar(held as never, 0, 3)[0]).toMatchObject({ duration: 3 });
  });
});

describe("chords the band can't read", () => {
  it("keep their place, as bars with no chord", () => {
    const { band, played, play } = rig();
    band({
      chords: ["C", "%", "F", "G"],
      bass: "roots",
      comping: "off",
      groove: "off",
      feel: "strict",
    });
    play(0, 16);
    const roots = played.filter((n) => n.part === "bass");
    const at = (bar: number) =>
      roots
        .filter((n) => n.time >= bar * 4 && n.time < bar * 4 + 4)
        .map((n) => n.notes[0]! % 12);
    expect(at(1)).toEqual([]);
    expect(at(2)[0]).toBe(5);
    expect(at(3)[0]).toBe(7);
  });

  it("a list of chords takes over from a chart", () => {
    const { band, played, play } = rig();
    const handle = band({ ...walking, bass: "roots", chart: "| C | C |" });
    handle.set({ chords: ["F"] });
    play(0, 4);
    expect(played[0]!.notes[0]! % 12).toBe(5);
    handle.set({ chart: "| G |" });
    const from = play(4, 8);
    expect(played.find((n) => n.time >= from)!.notes[0]! % 12).toBe(7);
  });
});

it("rock's overdriven guitar follows a change of room", () => {
  const { band, effects, play } = rig();
  const handle = band({
    chords: ["A"],
    style: "rock",
    instrument: "electric-guitar",
  });
  play(0, 4);
  handle.set({ room: 0.5 });
  play(4, 8);
  const drive = effects.filter((e) => e.bus === "band-drive");
  expect(drive.at(-1)).toMatchObject({ reverb: 0.5 });
});

it("the boogie guitar plays a chord's own fifth", () => {
  for (const [chord, fifth] of [
    ["Bdim", 5],
    ["Caug", 8],
    ["C7", 7],
  ] as const) {
    const { band, played, play } = rig();
    band({ chords: [chord], style: "shuffle", instrument: "electric-guitar" });
    play(0, 4);
    const own = pcs(
      played.filter((n) => n.part === "chords").flatMap((n) => n.notes),
    );
    expect(own.has(fifth), chord).toBe(true);
    if (fifth !== 7)
      expect(own.has((Note.chroma(chord[0]!)! + 7) % 12), chord).toBe(false);
  }
});

it("the boogie guitar plays no flat seventh over a major 7th chord", () => {
  for (const [chord, flat] of [
    ["Cmaj7", false],
    ["C7", true],
  ] as const) {
    const { band, played, play } = rig();
    band({ chords: [chord], style: "shuffle", instrument: "electric-guitar" });
    play(0, 32);
    const own = pcs(
      played.filter((n) => n.part === "chords").flatMap((n) => n.notes),
    );
    expect(own.has(10), chord).toBe(flat);
  }
});
