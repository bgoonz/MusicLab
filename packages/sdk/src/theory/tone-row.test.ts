import { describe, expect, it } from "vitest";
import { toneRow } from "./tone-row";

// Berg, Violin Concerto: G B♭ D F♯ A C E G♯ B C♯ E♭ F.
const BERG = ["G", "Bb", "D", "F#", "A", "C", "E", "G#", "B", "C#", "Eb", "F"];

describe("toneRow", () => {
  it("builds a matrix whose rows and columns are each all 12 pitch classes, with a constant diagonal", () => {
    const { matrix, row } = toneRow(BERG);
    expect(row).toEqual([7, 10, 2, 6, 9, 0, 4, 8, 11, 1, 3, 5]);
    expect(matrix[0]).toEqual(row);
    expect(matrix.map((r) => r[0])).toEqual([
      7, 4, 0, 8, 5, 2, 10, 6, 3, 1, 11, 9,
    ]);
    for (let i = 0; i < 12; i++) {
      expect(new Set(matrix[i]).size).toBe(12);
      expect(new Set(matrix.map((r) => r[i])).size).toBe(12);
      expect(matrix[i]![i]).toBe(7);
    }
  });

  it("labels forms relative to the row's first note by default", () => {
    const t = toneRow(BERG);
    expect(t.labels.rows[0]).toBe("P0");
    expect(t.labels.columns[0]).toBe("I0");
    expect(t.labels.retrogrades[0]).toBe("R0");
    expect(t.labels.retrogradeInversions[0]).toBe("RI0");
    expect(t.labels.rows[1]).toBe("P9"); // starts on E, 9 semitones above G
    expect(t.forms.P0).toEqual(t.row);
    expect(t.forms.R0).toEqual([...t.row].reverse());
    expect(t.forms.I0).toEqual(t.matrix.map((r) => r[0]));
    expect(t.forms.RI0).toEqual(t.matrix.map((r) => r[0]).reverse());
    expect(Object.keys(t.forms)).toHaveLength(48);
    expect(new Set(t.labels.rows).size).toBe(12);
  });

  it("labels with C = 0 when fixed", () => {
    const t = toneRow(BERG, { labels: "fixed" });
    expect(t.labels.rows[0]).toBe("P7");
    expect(t.labels.columns[1]).toBe("I10");
    expect(t.forms.P7).toEqual(t.row);
    expect(t.forms.P0![0]).toBe(0);
    expect(t.forms.I0![0]).toBe(0);
  });

  it("spells names with sharps, or flats", () => {
    expect(toneRow(BERG).names[0]!.slice(0, 4)).toEqual(["G", "A#", "D", "F#"]);
    expect(toneRow(BERG, { flats: true }).names[0]!.slice(0, 4)).toEqual([
      "G",
      "Bb",
      "D",
      "Gb",
    ]);
  });

  it("takes integers with t and e, or a string", () => {
    const ints = toneRow([7, 10, 2, 6, 9, 0, 4, 8, 11, 1, 3, 5]);
    expect(
      toneRow(["7", "t", "2", "6", "9", "0", "4", "8", "e", "1", "3", "5"])
        .matrix,
    ).toEqual(ints.matrix);
    expect(toneRow("7 t 2 6 9 0 4 8 e 1 3 5").matrix).toEqual(ints.matrix);
    expect(toneRow("G B♭ D F♯ A C E G♯ B C♯ E♭ F").row).toEqual(ints.row);
  });

  it("refuses anything but 12 different pitch classes", () => {
    expect(() => toneRow(BERG.slice(0, 11))).toThrow(RangeError);
    expect(() => toneRow([...BERG.slice(0, 11), "G"])).toThrow(
      /12 pitch classes/,
    );
    expect(() => toneRow([...BERG.slice(0, 11), 12])).toThrow(RangeError);
    expect(() => toneRow([...BERG.slice(0, 11), "Q"])).toThrow(RangeError);
  });
});
