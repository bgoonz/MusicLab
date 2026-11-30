import { describe, expect, it } from "vitest";
import { DRUM_KIT } from "./sound-catalog";
import { BASS, COMPING, DRUMS, bassNote, beatsOf, grid, hitsAt, only, scaled } from "./patterns";

describe("patterns", () => {
  it("reads a grid: accents, normal and ghost hits, held notes and row loudness", () => {
    const groove = grid({ kick: "X...x...", snare: "..X...o.", hat: "xx|xx xxxx" }, { velocity: { hat: 0.5 } });
    expect(groove).toMatchObject({ kind: "drums", every: "8n", steps: 8 });
    expect(hitsAt(groove, 0)).toEqual([{ step: 0, sound: "kick", velocity: 1, length: 1 }, { step: 0, sound: "hat", velocity: 0.3, length: 1 }]);
    expect(hitsAt(groove, 6).map((h) => [h.sound, h.velocity])).toEqual([["snare", 0.3], ["hat", 0.3]]);
    const comp = grid({ chord: "X--.x-.." }, { kind: "comping" });
    expect(comp.hits).toEqual([{ step: 0, sound: "chord", velocity: 1, length: 3 }, { step: 4, sound: "chord", velocity: 0.6, length: 2 }]);
    expect(beatsOf(comp).map((h) => [h.beat, h.beats])).toEqual([[0, 1.5], [2, 1]]);
    expect(hitsAt(groove, 12)).toEqual([]);
  });

  it("says what's wrong with a bad grid", () => {
    expect(() => grid({ kick: "X...", snare: "..X" })).toThrow(/3 steps; the first row has 4/);
    expect(() => grid({ kick: "X.?." })).toThrow(/"\?" in row "kick"/);
    expect(() => grid({ piano: "X..." }, { kind: "comping" })).toThrow(/named "chord"/);
    expect(() => grid({ ninth: "X..." }, { kind: "bass" })).toThrow(/root, third, fifth or octave/);
    expect(() => grid({ kick: "X..." }, { every: "32n" as never })).toThrow(/every must be/);
  });

  it("keeps patterns read-only, and filters and scales them into new ones", () => {
    expect(() => { (DRUMS.rock.hits as unknown[]).push({}); }).toThrow();
    expect(only(DRUMS.rock, "kick", "snare").hits.every((h) => h.sound !== "hat")).toBe(true);
    expect(scaled(DRUMS.rock, 2).hits.every((h) => h.velocity <= 1)).toBe(true);
    expect(scaled(DRUMS.rock, 0.5).hits[0]!.velocity).toBe(0.5);
  });

  it("uses only drums the kit has, and bars that fit their step", () => {
    for (const pattern of Object.values(DRUMS)) {
      for (const hit of pattern.hits) expect(Object.keys(DRUM_KIT), `${pattern.name}: ${hit.sound}`).toContain(hit.sound);
      expect(pattern.steps).toBe(pattern.every === "16n" ? 16 : 8);
    }
    for (const pattern of [...Object.values(COMPING), ...Object.values(BASS)]) expect(pattern.steps).toBe(8);
  });

  it("finds bass notes in a chord, with a slash chord's bass as the root", () => {
    expect(bassNote("root", "Am7")).toBe("A2");
    expect(bassNote("third", "Am7")).toBe("C3");
    expect(bassNote("fifth", "Bdim", 1)).toBe("F2");
    expect(bassNote("octave", "F")).toBe("F3");
    expect(bassNote("root", "C/E")).toBe("E2");
    expect(bassNote("fifth", "Csus4")).toBe("G2");
    expect(bassNote("root", "Xq")).toBeNull();
  });
});
