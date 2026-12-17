import { describe, expect, it } from "vitest";
import { parseAbc } from "../../../packages/sdk/src/reading/abc";
import { TUNES } from "./tunes";

const TICKS = 12; // a quarter note

function read(abc: string) {
  const tune = parseAbc(abc);
  const { beats, unit } = tune.meter;
  const bar = (beats * 4 * TICKS) / unit;
  const ticks = (q: number) => {
    const t = q * TICKS;
    if (Math.abs(t - Math.round(t)) > 1e-6)
      throw new Error(`${q} quarters is off the 12-tick grid`);
    return Math.round(t);
  };
  const lines = [
    0,
    ...(tune.barStarts ?? []).map(ticks),
    ticks(tune.length ?? 0),
  ];
  const bars = lines.slice(1).map((end, i) => end - lines[i]!);
  const notes = tune.notes.map((n) => ({
    start: ticks(n.start),
    length: ticks(n.length),
    midi: n.midi,
  }));
  return { tune, meter: `${beats}/${unit}`, bar, bars, notes };
}

describe("written tunes for the rhythm reader", () => {
  it("has unique ids", () => {
    const ids = TUNES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const t of TUNES)
    it(`${t.id} is well formed`, () => {
      const { tune, bar, bars, notes } = read(t.abc);
      expect(tune.dropped).toEqual([]);
      expect(tune.tempo).toBe(t.tempo);
      expect([4, 8]).toContain(tune.meter.unit);
      const pickup = bars[0]! < bar ? bars[0]! : 0;
      const full = pickup ? bars.slice(1) : bars;
      // Every bar after the pickup is full, the last one too.
      full.forEach((b, i) => expect(b, `bar ${i + 1}`).toBe(bar));
      expect(pickup).toBeLessThan(bar);
      expect(full.length).toBeGreaterThanOrEqual(8);
      expect(full.length).toBeLessThanOrEqual(16);
      expect(notes.length).toBeGreaterThanOrEqual(16);
      for (let i = 1; i < notes.length; i++)
        expect(notes[i - 1]!.start + notes[i - 1]!.length).toBeLessThanOrEqual(
          notes[i]!.start,
        );
      for (const n of notes) expect(n.length).toBeGreaterThan(0);
      if (t.kind === "bass")
        expect(Math.max(...notes.map((n) => n.midi))).toBeLessThan(60);
    });

  it("mixes meters like real music, in both sets", () => {
    const share = (list: typeof TUNES) => {
      const count: Record<string, number> = {};
      for (const t of list) {
        const m = read(t.abc).meter;
        count[m] = (count[m] ?? 0) + 1;
      }
      return Object.fromEntries(
        Object.entries(count).map(([m, n]) => [m, n / list.length]),
      );
    };
    const all = share(TUNES);
    expect(all["4/4"]).toBeGreaterThan(0.4);
    expect(all["4/4"]).toBeLessThan(0.6);
    expect(all["3/4"]).toBeGreaterThan(0.12);
    expect(all["2/4"]).toBeGreaterThan(0.04);
    expect(all["6/8"]).toBeGreaterThan(0.12);
    for (const set of [
      TUNES.filter((t) => t.heldOut),
      TUNES.filter((t) => !t.heldOut),
    ]) {
      const part = share(set);
      for (const m of ["4/4", "3/4", "2/4", "6/8"]) {
        expect(part[m], m).toBeGreaterThan(0);
        expect(Math.abs(part[m]! - all[m]!), m).toBeLessThan(0.1);
      }
    }
  });

  it("holds out every third tune", () => {
    TUNES.forEach((t, i) => expect(t.heldOut, t.id).toBe(i % 3 === 2));
    const share = TUNES.filter((t) => t.heldOut).length / TUNES.length;
    expect(share).toBeGreaterThan(0.3);
    expect(share).toBeLessThan(0.37);
    for (const kind of ["tune", "bass", "riff", "solo"])
      expect(
        TUNES.some((t) => t.heldOut && t.kind === kind),
        kind,
      ).toBe(true);
  });
});
