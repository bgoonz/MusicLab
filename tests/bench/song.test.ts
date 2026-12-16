/** The synthetic songs' truth is self-consistent, and a short one renders to non-silent stems. */
import { describe, expect, it } from "vitest";
import { canDecode, RATE } from "./tuner/samples";
import { arrange, RANGES } from "./song/arrange";
import { renderAudio } from "./song/render";
import { SONGS, shortSpec } from "./song/songs";

const EPS = 1e-9;

describe.each(SONGS)("song $id", (spec) => {
  const truth = arrange(spec);
  const spb = 60 / spec.tempo;
  const end = truth.sections.at(-1)!.end;

  it("has a plan within the brief", () => {
    expect(spec.tempo).toBeGreaterThanOrEqual(72);
    expect(spec.tempo).toBeLessThanOrEqual(150);
    expect(truth.lead).toBe(0.5);
    expect(end + 1.5).toBeGreaterThan(60);
    expect(end + 1.5).toBeLessThan(105);
    for (const s of spec.sections) expect(s.bars % 4).toBe(0);
  });

  it("puts beats at 60/tempo from the lead and downbeats every 4", () => {
    truth.beats.forEach((b, i) =>
      expect(Math.abs(b - (truth.lead + i * spb))).toBeLessThan(EPS),
    );
    expect(truth.downbeats).toEqual(truth.beats.filter((_, i) => i % 4 === 0));
    expect(truth.beats.length).toBe(
      spec.sections.reduce((n, s) => n + s.bars, 0) * 4,
    );
  });

  it("tiles the song with chords that change only on beats", () => {
    expect(truth.chords[0]!.time).toBeCloseTo(truth.lead, 9);
    truth.chords.forEach((c, i) => {
      expect(c.end).toBeGreaterThan(c.time);
      if (i > 0) expect(c.time).toBeCloseTo(truth.chords[i - 1]!.end, 9);
      const beat = (c.time - truth.lead) / spb;
      expect(Math.abs(beat - Math.round(beat))).toBeLessThan(1e-6);
      expect(c.symbol).toMatch(/^[A-G][b#]?(maj7|m7|7|dim|m)?(\/[A-G][b#]?)?$/);
    });
    expect(truth.chords.at(-1)!.end).toBeCloseTo(end, 9);
  });

  it("tiles the song with sections", () => {
    expect(truth.sections[0]!.start).toBeCloseTo(truth.lead, 9);
    truth.sections.forEach((s, i) => {
      if (i > 0) expect(s.start).toBeCloseTo(truth.sections[i - 1]!.end, 9);
    });
    expect(truth.beats.at(-1)! + spb).toBeCloseTo(end, 9);
  });

  it("keeps every note in range and the melody to one note at a time", () => {
    const { melody, bass, keys, drums } = truth.tracks;
    for (const [track, [lo, hi]] of [
      [melody, RANGES.melody],
      [bass, RANGES.bass],
      [keys, RANGES.keys],
    ] as const)
      for (const n of track) {
        expect(n.midi).toBeGreaterThanOrEqual(lo);
        expect(n.midi).toBeLessThanOrEqual(hi);
        expect(n.duration).toBeGreaterThan(0);
        expect(n.velocity).toBeGreaterThan(0);
        expect(n.velocity).toBeLessThanOrEqual(1);
        expect(n.time + n.duration).toBeLessThanOrEqual(end + EPS);
      }
    expect(melody.length).toBeGreaterThan(20);
    expect(bass.length).toBeGreaterThan(20);
    for (let i = 1; i < melody.length; i++)
      expect(melody[i]!.time).toBeGreaterThanOrEqual(
        melody[i - 1]!.time + melody[i - 1]!.duration - EPS,
      );
    expect(drums.length > 0).toBe(spec.drums !== null);
  });
});

it("has 8 songs with distinct ids, minor keys, tunings and the C-G-Am-F song", () => {
  expect(SONGS).toHaveLength(8);
  expect(new Set(SONGS.map((s) => s.id)).size).toBe(8);
  expect(SONGS.filter((s) => s.key.mode === "minor").length).toBeGreaterThanOrEqual(3);
  expect(SONGS.some((s) => s.tuningCents === -30)).toBe(true);
  expect(SONGS.some((s) => s.tuningCents === 20)).toBe(true);
  expect(
    SONGS.some((s) => s.tempo === 92 && s.progressions.verse.join(" ") === "C G Am F"),
  ).toBe(true);
});

describe.skipIf(!canDecode())("rendering", () => {
  it("makes non-silent stems that sum to the mix", () => {
    const { mix, stems } = renderAudio(shortSpec());
    expect(mix.length).toBeGreaterThan(8 * RATE);
    let peak = 0;
    for (const v of mix) peak = Math.max(peak, Math.abs(v));
    expect(peak).toBeGreaterThan(0.85);
    expect(peak).toBeLessThanOrEqual(0.9 + 1e-6);
    for (const stem of Object.values(stems)) {
      let sum = 0;
      for (const v of stem) sum += v * v;
      expect(Math.sqrt(sum / stem.length)).toBeGreaterThan(0.005);
    }
    let worst = 0;
    for (let i = 0; i < mix.length; i++)
      worst = Math.max(
        worst,
        Math.abs(
          stems.melody[i]! + stems.bass[i]! + stems.keys[i]! + stems.drums[i]! - mix[i]!,
        ),
      );
    expect(worst).toBeLessThan(1e-4);
  });
});
