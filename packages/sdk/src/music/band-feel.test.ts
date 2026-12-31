import { describe, expect, it, vi } from "vitest";
import type { BeatInfo, Clock } from "../timing/clock";

// Let a test make the arranger fail, to check the band falls back to playing plainly.
const failing = vi.hoisted(() => ({ on: false }));
vi.mock("./arrange", async (original) => {
  const real = await original<typeof import("./arrange")>();
  return {
    ...real,
    arrangeBar: (...args: Parameters<typeof real.arrangeBar>) => {
      if (failing.on) throw new Error("boom");
      return real.arrangeBar(...args);
    },
  };
});

const { createBand } = await import("./parts");
type Played = {
  part: string;
  kind: string;
  time: number;
  note?: unknown;
  drum?: string;
  opts?: Record<string, unknown>;
};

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
    play: (_p: unknown, time: number) =>
      played.push({ part: name, kind: "play", time }),
    note: (
      note: unknown,
      _d: unknown,
      time: number,
      opts?: Record<string, unknown>,
    ) => played.push({ part: name, kind: "note", note, time, opts }),
    notes: (note: unknown, _d: unknown, time: number) =>
      played.push({ part: name, kind: "notes", note, time }),
    drum: (drum: string, time: number) =>
      played.push({ part: name, kind: "drum", drum, time }),
    click: (time: number) => played.push({ part: name, kind: "click", time }),
  });
  const parts = { create: part } as never;
  const sound = { load: async () => {} } as never;
  const band = createBand(clock, parts, sound);
  const play = (bars: number) => {
    for (let bar = 0, time = 0; bar < bars; bar++) {
      for (let beat = 0; beat < 4; beat++, time++) {
        handle!({
          time,
          bar,
          beat,
          step: beat,
          tick: 0,
          bpm: 60,
          writtenBpm: 60,
          countingIn: false,
          isDownbeat: beat === 0,
          pass: 0,
          passStart: false,
          done: false,
          meter: { beats: 4, unit: 4 },
          onBeat: true,
          ui: () => {},
        } as BeatInfo);
      }
    }
  };
  return { band, played, play };
}

describe("lab.band feel", () => {
  it("plays a human band by default: drums, a bass line and voiced chords, a little off the grid", () => {
    const { band, played, play } = rig();
    band({ chords: ["Dm7", "G7", "Cmaj7", "Cmaj7"], style: "medium swing" });
    play(4);
    expect(played.some((p) => p.part === "drums" && p.kind === "drum")).toBe(
      true,
    );
    expect(
      played.filter((p) => p.part === "bass").length,
    ).toBeGreaterThanOrEqual(16);
    expect(played.some((p) => p.part === "chords")).toBe(true);
    expect(played.some((p) => p.time !== Math.round(p.time))).toBe(true);
    expect(played.some((p) => p.kind === "play")).toBe(false);
  });

  it.each([
    ["bossa", "two-beat"],
    ["blues", "roots"],
  ])(
    "a %s section has that style's own bass line, as a whole band in it has",
    (style, bass) => {
      /** Bar 3's bass notes, by where they fall. */
      const line = (options: object) => {
        const { band, played, play } = rig();
        const handle = band({ humanize: 0, ...options } as never);
        expect(handle.styleAt(2).bass).toBe(bass);
        play(3);
        return played
          .filter((p) => p.part === "bass" && p.time >= 7.9)
          .map((p) => Math.round(p.time * 4) / 4);
      };
      const chords = "Dm7 | G7 | [B] Cmaj7 | Cmaj7 |";
      const whole = line({ chart: `[A] ${chords}`, style });
      expect(
        line({
          chart: `[A] ${chords}`,
          style: "medium swing",
          sections: { B: { style } },
        }),
      ).toEqual(whole);
      expect(
        line({
          chart: `[A] ${chords.replace("[B]", `[B: ${style}]`)}`,
          style: "medium swing",
        }),
      ).toEqual(whole);
      // A line named for the section is that one.
      const { band } = rig();
      const named = band({
        chart: `[A] ${chords}`,
        sections: { B: { style, bass: "walking" } },
      });
      expect(named.styleAt(2).bass).toBe("walking");
    },
  );

  it("feel strict plays the patterns on the grid as before", () => {
    const { band, played, play } = rig();
    band({ chords: ["C"], style: "rock", feel: "strict" });
    play(2);
    expect(played.filter((p) => p.kind === "play").length).toBeGreaterThan(0);
  });

  it("falls back to playing plainly when the arranger fails, and never goes silent", () => {
    const { band, played, play } = rig();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    failing.on = true;
    try {
      band({ chords: ["C", "F"], style: "pop" });
      expect(() => play(2)).not.toThrow();
    } finally {
      failing.on = false;
    }
    expect(
      played.filter((p) => p.part === "drums" && p.kind === "play"),
    ).toHaveLength(2);
    expect(played.filter((p) => p.part === "bass").length).toBeGreaterThan(0);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
