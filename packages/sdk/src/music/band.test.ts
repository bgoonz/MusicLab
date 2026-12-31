import { describe, expect, it } from "vitest";
import { Note } from "tonal";
import type { BeatInfo, Clock } from "../timing/clock";
import { createBand, type Parts } from "./parts";
import { COMPING, GROOVES, type Pattern } from "./patterns";
import type { Sound } from "../sound/sound";

type Played = {
  part: string;
  kind: string;
  pattern?: Pattern;
  time: number;
  bpm?: number;
  seconds?: number;
  chord?: string;
  note?: number | string;
  drum?: string;
};

/** A band on a fake clock: drive it beat by beat and see what each part was asked to play. */
function rig() {
  let handle: ((info: BeatInfo) => void) | null = null;
  const played: Played[] = [];
  const clock = {
    meter: { beats: 4, unit: 4 },
    onBeat: (fn: (info: BeatInfo) => void) => (
      (handle = fn),
      () => (handle = null)
    ),
  } as unknown as Clock;
  const part = (name: string) => ({
    play: (
      pattern: Pattern,
      time: number,
      bpm: number,
      opts: { chord?: string } = {},
    ) =>
      played.push({
        part: name,
        kind: "play",
        pattern,
        time,
        bpm,
        chord: opts.chord,
      }),
    note: (note: number | string, seconds: number, time: number) =>
      played.push({ part: name, kind: "note", note, seconds, time }),
    notes: (_notes: number[], seconds: number, time: number) =>
      played.push({ part: name, kind: "notes", seconds, time }),
    drum: (drum: string, time: number) =>
      played.push({ part: name, kind: "drum", drum, time }),
    click: (time: number) => played.push({ part: name, kind: "click", time }),
  });
  const parts = { create: part } as unknown as Parts;
  const sound = { load: async () => {} } as unknown as Sound;
  const band = createBand(clock, parts, sound);
  /** Play `bars` bars with a beat a second, in 4/4 unless `beats` and `unit` say otherwise. */
  const play = (bars: number, beats = 4, unit = 4) => {
    const bpm = (60 * 4) / unit;
    for (let bar = 0, time = 0; bar < bars; bar++) {
      for (let beat = 0; beat < beats; beat++, time++) {
        handle!({
          time,
          bar,
          beat,
          step: beat,
          tick: 0,
          bpm,
          writtenBpm: bpm,
          countingIn: false,
          isDownbeat: beat === 0,
          pass: 0,
          passStart: false,
          done: false,
          meter: { beats, unit },
          onBeat: true,
          ui: () => {},
        } as BeatInfo);
      }
    }
  };
  return { band, played, play };
}

describe("lab.band in meters whose beat isn't a quarter", () => {
  it.each([
    [6, 8],
    [7, 8],
    [2, 2],
  ])("fills a %i/%i bar once, in time with the clock", (beats, unit) => {
    for (const feel of ["human", "strict"] as const) {
      const { band, played, play } = rig();
      band({
        chart: `| ${beats}/${unit} Am | G | F | E7 |`,
        groove: "rock",
        comping: "pulse",
        bass: "walking",
        feel,
        humanize: 0,
      });
      play(1, beats, unit);
      // A beat a second: every note is inside the bar, and the bar is played to its last beat.
      const starts = played.flatMap(({ pattern, bpm, time }) =>
        pattern ? pattern.at(time, bpm!).map((e) => e.time) : [time],
      );
      expect(Math.max(...starts), feel).toBeLessThan(beats);
      expect(Math.max(...starts), feel).toBeGreaterThanOrEqual(beats - 1.01);
      const bass = played.filter((p) => p.part === "bass");
      expect(Math.max(...bass.map((p) => p.seconds!)), feel).toBeLessThan(1.6);
    }
  });
});

const beatsOf = (pattern: Pattern | undefined) =>
  pattern!.events.map((e) => e.beat);
const pitchClass = (note: number | string | undefined) =>
  Note.pitchClass(Note.fromMidi(note as number));

describe("lab.band: styles written in the chart", () => {
  it("plays each section in the style its chart mark names", () => {
    const { band, played, play } = rig();
    const handle = band({
      chart: "[A: bossa] | C | C | [B: medium swing] | Dm7 | G7 |",
      feel: "strict",
    });
    expect(handle.styleAt(0)).toMatchObject({
      groove: "bossa",
      comping: "bossa",
      bass: "two-beat",
    });
    expect(handle.styleAt(2)).toMatchObject({
      groove: "swing",
      comping: "charleston",
      bass: "walking",
    });
    play(4);
    const drums = played.filter((p) => p.part === "drums" && p.kind === "play");
    expect(beatsOf(drums[0]!.pattern)).toEqual(beatsOf(GROOVES.bossa!));
    expect(beatsOf(drums[2]!.pattern)).toEqual(beatsOf(GROOVES.swing!));
    const chords = played.filter((p) => p.part === "chords");
    expect(beatsOf(chords[0]!.pattern)).toEqual(beatsOf(COMPING.bossa!));
    // Bossa: root and the fifth below (two-beat); swing: a walking line, a note a beat.
    const bass = played.filter((p) => p.part === "bass");
    expect(
      bass.filter((b) => b.time < 8).map((b) => pitchClass(b.note)),
    ).toEqual(["C", "G", "C", "G"]);
    expect(bass.filter((b) => b.time >= 8)).toHaveLength(8);
    expect(played.some((p) => p.drum === "crash" && p.time === 8)).toBe(true);
  });

  it("lets the tool's sections win over the chart's, a section at a time", () => {
    const { band } = rig();
    const handle = band({
      chart: "[A: bossa] | C | [B: medium swing] | F |",
      sections: { B: { comping: "pulse" } },
    });
    expect(handle.styleAt(1)).toMatchObject({
      groove: "swing",
      comping: "pulse",
      bass: "walking",
    });
    handle.set({ sections: { B: { style: "gospel" } } });
    expect(handle.styleAt(1)).toMatchObject({
      groove: "gospel",
      comping: "gospel",
      bass: "roots",
    });
  });

  it("keeps a part the player took over off in every section", () => {
    const { band, played, play } = rig();
    band({
      chart: "[A: bossa] | C | [B: medium swing] | F |",
      bass: false,
      comping: "off",
      feel: "strict",
    });
    play(2);
    expect(
      played.filter((p) => p.part === "bass" || p.part === "chords"),
    ).toEqual([]);
    expect(
      played.filter((p) => p.part === "drums" && p.kind === "play"),
    ).toHaveLength(2);
  });

  it("plays two-beat bass on its own: the root, then the fifth below", () => {
    const { band, played, play } = rig();
    band({
      chords: ["F", "C"],
      bass: "two-beat",
      groove: "off",
      comping: "off",
      feel: "strict",
    });
    play(2);
    expect(played.map((p) => Note.fromMidi(p.note as number))).toEqual([
      "F2",
      "C2",
      "C2",
      "G1",
    ]);
  });
});

describe("lab.band: several chords, or none, in a bar", () => {
  const strict = { feel: "strict", groove: "off", bass: false } as const;

  it("plays a bar in the chart's own meter where its chords are written", () => {
    const { band, played, play } = rig();
    band({ chart: "| 3/4 C | C G |", comping: "pulse", ...strict });
    play(2, 3);
    const chords = played.filter((p) => p.part === "chords");
    expect(chords.map((p) => [p.chord, p.time])).toEqual([
      ["C", 0],
      ["C", 3],
      ["G", 4.5],
    ]);
  });

  it("fills a bar longer than its patterns, with feel strict too", () => {
    const { band, played, play } = rig();
    band({
      chords: ["F"],
      bass: "two-beat",
      groove: "rock",
      comping: "pulse",
      feel: "strict",
    });
    play(1, 5);
    const of = (part: string) => played.filter((p) => p.part === part);
    expect(
      Math.max(...beatsOf(of("drums")[0]!.pattern)),
    ).toBeGreaterThanOrEqual(4);
    expect(beatsOf(of("chords")[0]!.pattern)).toEqual([0, 1, 2, 3, 4]);
    expect(of("bass").map((p) => [p.time, pitchClass(p.note)])).toEqual([
      [0, "F"],
      [2, "C"],
      [4, "F"],
    ]);
  });

  it("reads chords written with ♭ and Δ", () => {
    const { band, played, play } = rig();
    band({ chords: ["B♭", "E♭Δ7"], comping: "pulse", ...strict });
    play(2);
    expect(played.map((p) => p.chord)).toEqual(["Bb", "Ebmaj7"]);
  });

  it("strikes the second chord of a bar when the rhythm holds one chord", () => {
    const { band, played, play } = rig();
    band({ chart: "| C G |", comping: "sustain", ...strict });
    play(1);
    const chords = played.filter((p) => p.part === "chords");
    expect(chords.map((p) => [p.chord, p.time])).toEqual([
      ["C", 0],
      ["G", 2],
    ]);
    expect(beatsOf(chords[1]!.pattern)).toEqual([0]);
  });
});

describe("lab.band: a style's own chord instrument", () => {
  it("plays reggae, country and blues on guitar when the tool names no instrument", () => {
    const { band } = rig();
    expect(band({ style: "reggae" }).styleAt(0).instrument).toBe(
      "electric-guitar",
    );
    expect(band({ style: "country" }).styleAt(0).instrument).toBe(
      "steel-guitar",
    );
    expect(band({ style: "blues" }).styleAt(0).instrument).toBe(
      "electric-guitar",
    );
    expect(band({ style: "pop" }).styleAt(0).instrument).toBe("piano");
  });

  it("goes back to the piano for a style without one", () => {
    const { band } = rig();
    const handle = band({ style: "reggae" });
    handle.set({ style: "pop" });
    expect(handle.styleAt(0).instrument).toBe("piano");
  });

  it("never overrides an instrument the tool chose, now or later", () => {
    const { band } = rig();
    expect(
      band({ style: "reggae", instrument: "organ" }).styleAt(0).instrument,
    ).toBe("organ");
    const handle = band({ instrument: "electric-piano" });
    handle.set({ style: "blues" });
    expect(handle.styleAt(0).instrument).toBe("electric-piano");
    const charted = band({
      chart: "[A] | C | [B: reggae] | C |",
      instrument: "organ",
    });
    expect(charted.styleAt(1).instrument).toBe("organ");
  });

  it("applies in a chart section when the tool named none", () => {
    const { band } = rig();
    const handle = band({ chart: "[A] | C | [B: reggae] | C |" });
    expect(handle.styleAt(0).instrument).toBe("piano");
    expect(handle.styleAt(1).instrument).toBe("electric-guitar");
  });
});

describe("lab.band: rock's overdriven guitar", () => {
  /** A band whose chords part records the bus of every note, on a sound that has effects. */
  function driven(options: Parameters<ReturnType<typeof createBand>>[0]) {
    let handle: ((info: BeatInfo) => void) | null = null;
    const clock = {
      meter: { beats: 4, unit: 4 },
      onBeat: (fn: (info: BeatInfo) => void) => ((handle = fn), () => {}),
    } as unknown as Clock;
    const buses: (string | undefined)[] = [];
    const set: Record<string, unknown>[] = [];
    const off = { eq: null, reverb: 0, delay: null, drive: 0 };
    const part = (name: string) => ({
      note: (_n: unknown, _d: unknown, _t: unknown, o: { bus?: string }) =>
        name === "chords" && buses.push(o.bus),
      notes: (_n: unknown, _d: unknown, _t: unknown, o: { bus?: string }) =>
        name === "chords" && buses.push(o.bus),
      drum: () => {},
      click: () => {},
      effects: () => off,
    });
    const sound = {
      load: async () => {},
      effects: (bus: string, settings?: Record<string, unknown>) => {
        if (settings) set.push({ bus, ...settings });
        return off;
      },
    } as unknown as Sound;
    const band = createBand(clock, { create: part } as unknown as Parts, sound);
    band({ chords: ["A", "D"], ...options });
    for (let bar = 0; bar < 4; bar++)
      handle!({
        time: bar * 4,
        bar,
        beat: 0,
        step: 0,
        tick: 0,
        bpm: 120,
        writtenBpm: 120,
        countingIn: false,
        isDownbeat: true,
        pass: 0,
        passStart: false,
        done: false,
        meter: { beats: 4, unit: 4 },
        onBeat: true,
        ui: () => {},
      } as BeatInfo);
    return { buses, set };
  }

  it("plays an electric guitar in rock through the drive bus", () => {
    const { buses, set } = driven({
      style: "rock",
      instrument: "electric-guitar",
    });
    expect(buses.length).toBeGreaterThan(0);
    expect(buses.every((bus) => bus === "band-drive")).toBe(true);
    expect(set.find((s) => s.bus === "band-drive")?.drive).toBeGreaterThan(0);
  });

  it("leaves other instruments and styles clean", () => {
    expect(
      driven({ style: "rock", instrument: "piano" }).buses.includes(
        "band-drive",
      ),
    ).toBe(false);
    expect(
      driven({ style: "pop", instrument: "electric-guitar" }).buses.includes(
        "band-drive",
      ),
    ).toBe(false);
  });
});
