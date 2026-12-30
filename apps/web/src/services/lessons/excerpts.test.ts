import { describe, expect, it } from "vitest";
import { LIMITS_EXCERPT } from "@practice-lab/protocol";
import type { ParsedPart } from "../../excerpts/musicxml";
import {
  EXCERPT_PART_BYTES,
  firestoreSize,
  newExcerptRecord,
  storablePart,
} from "./excerpts";

/** A long six-string tab part: within the measure and note counts, but several megabytes as a document. */
function denseTab(
  measures: number = LIMITS_EXCERPT.measures,
  notesPerMeasure = 15,
): ParsedPart {
  const strum = Array.from({ length: 6 }, (_, i) => i);
  return {
    id: "P1",
    name: "Guitar",
    measures: Array.from({ length: measures }, (_, i) => ({
      number: String(i + 1),
      start: i * 4,
      length: 4,
      meter: { beats: 4, unit: 4 as const },
      key: "E",
      clef: "treble" as const,
    })),
    notes: Array.from({ length: measures * notesPerMeasure }, (_, i) => ({
      start:
        Math.floor(i / notesPerMeasure) * 4 +
        (i % notesPerMeasure) * (4 / notesPerMeasure),
      length: 4 / notesPerMeasure,
      measure: Math.floor(i / notesPerMeasure),
      pitches: strum.map((s) => 40 + s * 5),
      frets: strum.map((s) => ({
        string: s + 1,
        fret: 12,
        bend: 0.5,
        hammer: true as const,
      })),
      fingers: strum.map(() => 1),
    })),
    tempoMarks: [{ start: 0, bpm: 120 }],
    tuning: [40, 45, 50, 55, 59, 64],
  };
}

describe("storablePart", () => {
  it("counts Firestore sizes", () => {
    expect(firestoreSize({ a: "é", b: [1, 2], c: null, d: true })).toBe(
      2 + 3 + (2 + 16) + (2 + 1) + (2 + 1),
    );
  });

  it("keeps a long tab passage under Firestore's 1 MiB by storing just the chosen bars", () => {
    const part = denseTab();
    expect(part.notes.length).toBeLessThanOrEqual(LIMITS_EXCERPT.notes);
    expect(firestoreSize(part)).toBeGreaterThan(1_048_576);
    const stored = storablePart(part, 20, 29);
    expect(stored.source.measures).toHaveLength(10);
    expect(stored).toMatchObject({ from: 0, to: 9 });
    expect(firestoreSize(stored.source)).toBeLessThanOrEqual(
      EXCERPT_PART_BYTES,
    );
    const record = newExcerptRecord("uid", {
      title: "Riff",
      pieceTitle: "Song",
      fileName: "song.gp",
      part,
      from: 20,
      to: 29,
    });
    expect(firestoreSize(record)).toBeLessThan(1_048_576);
  });

  it("keeps a small part whole", () => {
    const part = denseTab(8, 4);
    expect(storablePart(part, 2, 3)).toEqual({ source: part, from: 2, to: 3 });
  });

  it("refuses, with a clear message, bars that are too big even on their own", () => {
    expect(() =>
      storablePart(denseTab(), 0, LIMITS_EXCERPT.measures - 1),
    ).toThrow(/Choose fewer bars/);
  });
});
