import { describe, expect, it } from "vitest";
import { NOTES, POLY, STRUCK, decodePoly, type Posterior } from "./note-lines";

/** Two notes the model is sure were struck (onset 0.9) and one it only half heard (onset 0.4). */
function heard(): Posterior {
  const length = 200;
  const p = {
    frames: new Float32Array(length * NOTES),
    onsets: new Float32Array(length * NOTES),
    length,
  };
  const note = (
    midi: number,
    from: number,
    frames: number,
    onset: number,
    level = 0.7,
  ) => {
    for (let t = from; t < from + frames; t++)
      p.frames[t * NOTES + midi - 21] = level;
    p.onsets[from * NOTES + midi - 21] = onset;
  };
  note(60, 10, 40, 0.9);
  note(64, 10, 40, 0.9);
  // A ringing string the model starts again.
  note(67, 90, 40, 0.4, 0.3);
  return p;
}

describe("STRUCK", () => {
  it("keeps the sure attacks and drops the half-heard one that the app's usual decode writes", () => {
    const p = heard();
    const all = decodePoly(p, POLY);
    const struck = decodePoly(p, STRUCK);
    expect(all.map((n) => n.midi).sort()).toEqual([60, 64, 67]);
    expect(struck.map((n) => n.midi).sort()).toEqual([60, 64]);
    expect(struck.length).toBeLessThan(all.length);
  });
});
