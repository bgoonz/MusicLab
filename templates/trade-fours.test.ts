import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Trade Fours' "Play the notes" scoring: the template's own matchPhrase (the block between
 * `phrase-math:start` and `phrase-math:end`, pure, so it runs here as is).
 */
const source = readFileSync(
  new URL("./trade-fours.html", import.meta.url),
  "utf8",
);
const block =
  /\/\* phrase-math:start \*\/([\s\S]*?)\/\* phrase-math:end \*\//.exec(
    source,
  )![1]!;

interface Note {
  midi: number;
  time: number;
}
const matchPhrase = new Function(`${block}; return matchPhrase;`)() as (
  phrase: Note[],
  played: Note[],
  options: { beat: number },
) => { matched: boolean[]; score: number };

const BEAT = 0.5; // 120 BPM
// C D E G on the beat, starting at 10 s.
const PHRASE: Note[] = [60, 62, 64, 67].map((midi, i) => ({
  midi,
  time: 10 + i * BEAT,
}));
const shift = (notes: Note[], by: { midi?: number; time?: number }) =>
  notes.map((n) => ({
    midi: n.midi + (by.midi ?? 0),
    time: n.time + (by.time ?? 0),
  }));

describe("Trade Fours: matchPhrase", () => {
  it("counts an exact echo", () => {
    expect(matchPhrase(PHRASE, PHRASE, { beat: BEAT })).toEqual({
      matched: [true, true, true, true],
      score: 1,
    });
  });

  it("counts every note an octave low", () => {
    const result = matchPhrase(PHRASE, shift(PHRASE, { midi: -12 }), {
      beat: BEAT,
    });
    expect(result.score).toBe(1);
  });

  it("counts a note a semitone off, but not two", () => {
    const played = PHRASE.map((n, i) => ({
      ...n,
      midi: n.midi + (i === 1 ? 1 : i === 2 ? 2 : 0),
    }));
    expect(matchPhrase(PHRASE, played, { beat: BEAT }).matched).toEqual([
      true,
      true,
      false,
      true,
    ]);
  });

  it("counts notes a quarter of a beat late, and a whole phrase started up to a beat late", () => {
    expect(
      matchPhrase(PHRASE, shift(PHRASE, { time: BEAT / 4 }), { beat: BEAT })
        .score,
    ).toBe(1);
    // Started a beat late but in time with itself: still the phrase (Bryan: scored liberally).
    expect(
      matchPhrase(PHRASE, shift(PHRASE, { time: BEAT }), { beat: BEAT }).score,
    ).toBe(1);
    // Two beats late is too late.
    expect(
      matchPhrase(PHRASE, shift(PHRASE, { time: 2 * BEAT }), { beat: BEAT })
        .score,
    ).toBeLessThan(1);
  });

  it("doesn't count the right notes in the wrong order", () => {
    const backwards = [...PHRASE]
      .reverse()
      .map((n, i) => ({ midi: n.midi, time: PHRASE[i]!.time }));
    expect(
      matchPhrase(PHRASE, backwards, { beat: BEAT }).score,
    ).toBeLessThanOrEqual(0.5);
  });

  it("scores half the notes missing as a half", () => {
    const result = matchPhrase(PHRASE, [PHRASE[0]!, PHRASE[2]!], {
      beat: BEAT,
    });
    expect(result).toEqual({ matched: [true, false, true, false], score: 0.5 });
  });

  it("ignores extra notes", () => {
    const extras = [
      { midi: 70, time: 10.1 },
      { midi: 55, time: 10.7 },
      { midi: 66, time: 11.2 },
      { midi: 61, time: 12 },
    ];
    expect(
      matchPhrase(PHRASE, [...extras, ...PHRASE], { beat: BEAT }).score,
    ).toBe(1);
  });

  it("takes the played notes in order, once each", () => {
    // One C played: it can't count for two Cs.
    const twice = [
      { midi: 60, time: 10 },
      { midi: 60, time: 10.1 },
    ];
    expect(
      matchPhrase(twice, [{ midi: 60, time: 10.05 }], { beat: BEAT }),
    ).toEqual({ matched: [true, false], score: 0.5 });
  });
});
