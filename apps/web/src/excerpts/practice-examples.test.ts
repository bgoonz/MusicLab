import { ExcerptSchema } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { practiceExamples } from "./practice-examples";

describe("practice examples", () => {
  for (const [tool, examples] of practiceExamples) {
    for (const sample of Object.values(examples)) {
      it(`${tool} / ${sample.title} fills every bar and plays the written pitches`, () => {
        ExcerptSchema.parse(sample);
        expect(sample.tempo).toBeLessThanOrEqual(70);
        let beat = 0;
        for (const note of sample.notes) {
          expect(note.start).toBe(beat);
          expect(note.measure).toBe(Math.floor(beat / 4));
          expect(note.length).toBeGreaterThan(0);
          beat += note.length;
          expect(beat).toBeLessThanOrEqual((note.measure + 1) * 4);
          if (tool === "template:tab-riff-trainer") {
            const fret = note.frets![0]!;
            expect(sample.tuning!.at(-fret.string)! + fret.fret).toBe(
              note.pitches[0],
            );
          }
        }
        expect(beat).toBe(sample.measures.length * 4);
      });
    }
  }
});
