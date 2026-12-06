import { Chord } from "tonal";
import { describe, expect, it } from "vitest";
import { parseLength } from "./notation";
import { rhythm } from "./patterns";
import { randomizer, type RandomProgression } from "./randomizer";

const close = (value: number, expected: number) => expect(value).toBeCloseTo(expected, 6);

function symbols(progression: RandomProgression) {
  return progression.chords.map((chord) => chord.symbol);
}

function numerals(progression: RandomProgression) {
  return progression.chords.map((chord) => chord.numeral);
}

describe("progression", () => {
  it("repeats a roll from the same seed", () => {
    const options = { key: "F", mode: "major" as const, level: "diatonic" as const, bars: 8 };
    expect(randomizer.seeded("week-3").progression(options)).toEqual(randomizer.seeded("week-3").progression(options));
    expect(symbols(randomizer.seeded(1).progression(options))).not.toEqual(symbols(randomizer.seeded(2).progression(options)));
  });

  it("starts at home and ends on the dominant, using only I, IV and V when asked", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const rolled = randomizer.seeded(seed).progression({ key: "C", mode: "major", level: "simple", bars: 4 });
      expect(rolled.chords[0]).toMatchObject({ numeral: "I", symbol: "C", degree: 0 });
      expect(rolled.chords[3]).toMatchObject({ numeral: "V", symbol: "G", degree: 4 });
      for (const numeral of numerals(rolled)) expect(["I", "IV", "V"]).toContain(numeral);
    }
  });

  it("uses a major V in minor, and seventh chords when asked", () => {
    const simple = randomizer.seeded(4).progression({ key: "A", mode: "minor", level: "simple", bars: 4 });
    expect(simple.chords[0]).toMatchObject({ numeral: "i", symbol: "Am" });
    expect(simple.chords.at(-1)).toMatchObject({ numeral: "V", symbol: "E" });
    expect(numerals(simple).every((numeral) => ["i", "iv", "V"].includes(numeral))).toBe(true);

    const sevenths = randomizer.seeded(4).progression({ key: "C", level: "sevenths", bars: 4 });
    expect(sevenths.chords[0]!.symbol).toBe("Cmaj7");
    expect(sevenths.chords.at(-1)!.symbol).toBe("G7");
    expect(sevenths.chords.every((chord) => /7|ø|°/.test(chord.numeral))).toBe(true);
  });

  it("keeps locked numerals and retunes them with the key", () => {
    const locked = ["I", null, "ii", "V"] as const;
    const inC = randomizer.seeded(9).progression({ key: "C", bars: 4, locked });
    const inBb = randomizer.seeded(9).progression({ key: "Bb", bars: 4, locked });
    expect(numerals(inC)).toEqual(["I", expect.any(String), "ii", "V"]);
    expect(inC.chords[2]).toMatchObject({ symbol: "Dm" });
    expect(inBb.chords[0]!.symbol).toBe("Bb");
    expect(inBb.chords[2]!.symbol).toBe("Cm");
    expect(inBb.chords[3]!.symbol).toBe("F");
  });

  it("lets color step outside the key, and a secondary dominant still resolves", () => {
    const rolls = Array.from({ length: 40 }, (_, seed) => randomizer.seeded(seed + 1).progression({ key: "C", level: "color", bars: 8 }));
    const outside = rolls.flatMap((roll) => roll.chords).filter((chord) => chord.function === "secondary" || chord.function === "borrowed");
    expect(outside.length).toBeGreaterThan(0);
    for (const roll of rolls) {
      roll.chords.forEach((chord, index) => {
        expect(Chord.get(chord.symbol).empty, chord.symbol).toBe(false);
        if (chord.function !== "secondary" || index === roll.chords.length - 1) return;
        const target = chord.numeral.slice(chord.numeral.indexOf("/") + 1);
        expect(roll.chords[index + 1]!.numeral).toBe(target);
      });
    }
    const borrowed = randomizer.seeded(3).progression({ key: "G", mode: "major", level: "color", bars: 4, locked: [null, "iv", null, null] });
    expect(borrowed.chords[1]).toMatchObject({ numeral: "iv", symbol: "Cm", function: "borrowed" });
  });

  it("rejects a key or numeral it can't spell", () => {
    expect(() => randomizer.progression({ key: "H", seed: 1 })).toThrow(/unknown key/);
    expect(() => randomizer.progression({ key: "C", locked: ["XYZ"], seed: 1 })).toThrow(/unknown numeral/);
    expect(() => randomizer.progression({ level: "jazz" as "diatonic", seed: 1 })).toThrow(/level/);
    expect(randomizer.seeded(1).progression({ key: "C", bars: 100 }).chords).toHaveLength(16);
  });
});

describe("rhythm", () => {
  it("fills the bar, and the grid is a lab.patterns rhythm of the same attacks", () => {
    for (const subdivision of ["eighth", "sixteenth", "triplet"] as const) {
      const rolled = randomizer.seeded(`rhythm-${subdivision}`).rhythm({ beats: 4, subdivision, density: "medium" });
      const span = rolled.cells.reduce((sum, cell) => sum + cell.duration, 0);
      close(span, 4);
      expect(rolled.cells.some((cell) => !cell.rest)).toBe(true);
      const pattern = rhythm(rolled.grid, { step: rolled.step });
      const attacks = rolled.cells.filter((cell) => !cell.rest);
      expect(pattern.events).toHaveLength(attacks.length);
      pattern.events.forEach((event, index) => {
        close(event.beat, attacks[index]!.beat);
        close(event.duration ?? 0, attacks[index]!.duration);
      });
    }
  });

  it("stays inside the beat when ties are off", () => {
    const rolled = randomizer.seeded(5).rhythm({ subdivision: "sixteenth", ties: false, density: "busy" });
    for (const cell of rolled.cells) {
      const start = Math.floor(cell.beat + 1e-6);
      const end = Math.floor(cell.beat + cell.duration - 1e-6);
      expect(end).toBe(start);
    }
  });

  it("repeats from a seed", () => {
    const options = { beats: 3, subdivision: "triplet" as const, density: "sparse" as const };
    expect(randomizer.seeded("bar").rhythm(options)).toEqual(randomizer.seeded("bar").rhythm(options));
  });
});

describe("melody", () => {
  it("stays in the scale and the range, and ends on the tonic", () => {
    const bar = {
      beats: 4,
      step: 0.5,
      grid: "x-x-x-x-",
      cells: [0, 1, 2, 3].map((beat) => ({ beat, duration: 1, rest: false })),
    };
    const lick = randomizer.seeded(8).melody({ key: "Eb", mode: "major", range: [60, 72], motion: "mixed", rhythm: bar });
    expect(lick.scale).toBe("Eb major");
    expect(lick.notes.map((note) => note.degree)).toHaveLength(4);
    expect(lick.notes[0]!.degree).toBe(0);
    expect(lick.notes.at(-1)!.degree).toBe(0);
    const allowed = new Set(["Eb", "F", "G", "Ab", "Bb", "C", "D"]);
    for (const note of lick.notes) {
      expect(note.note).toBeTruthy();
      expect(allowed.has(note.note!.replace(/\d/, ""))).toBe(true);
      const token = lick.staff[lick.notes.indexOf(note)]!;
      const length = token.includes(":") ? token.slice(token.indexOf(":") + 1) : "1";
      expect(parseLength(length)).toBeCloseTo(note.duration, 6);
    }
  });

  it("gives a two-note lick two different pitches", () => {
    const bar = {
      beats: 2,
      step: 1,
      grid: "xx",
      cells: [0, 1].map((beat) => ({ beat, duration: 1, rest: false })),
    };
    const lick = randomizer.seeded(1).melody({ key: "Bb", mode: "major", range: [60, 72], rhythm: bar });
    expect(lick.notes[0]!.note).not.toBe(lick.notes[1]!.note);
    expect(lick.notes[0]!.degree).toBe(0);
  });

  it("puts rests where the rhythm rests", () => {
    const rhythm = randomizer.seeded(2).rhythm({ density: "sparse", rests: true });
    const lick = randomizer.seeded(2).melody({ key: "D", mode: "minor", rhythm, motion: "step" });
    expect(lick.notes.map((note) => note.note === null)).toEqual(rhythm.cells.map((cell) => cell.rest));
    expect(lick.scale).toBe("D minor");
  });
});

describe("prompt", () => {
  it("builds one roll from a seed, and the next call on that object continues", () => {
    const options = { level: "diatonic" as const, bars: 4, subdivision: "eighth" as const, density: "medium" as const };
    const first = randomizer.seeded("passage-7").prompt(options);
    const again = randomizer.seeded("passage-7").prompt(options);
    expect(again).toEqual(first);
    expect(first.melody.key).toBe(first.progression.key);
    expect(first.melody.notes).toHaveLength(first.rhythm.cells.length);
    const same = randomizer.seeded("passage-7");
    same.prompt(options);
    expect(symbols(same.prompt(options).progression)).not.toEqual(symbols(first.progression));
  });

  it("only spells chords tonal can voice", () => {
    for (let seed = 1; seed <= 15; seed++) {
      for (const level of ["simple", "diatonic", "sevenths", "color"] as const) {
        const roll = randomizer.seeded(seed).prompt({ key: seed % 2 ? "Bb" : "F#", mode: seed % 2 ? "major" : "minor", level, bars: 6 });
        for (const chord of roll.progression.chords) expect(Chord.get(chord.symbol).empty, `${level} ${chord.numeral} ${chord.symbol}`).toBe(false);
      }
    }
  });
});
