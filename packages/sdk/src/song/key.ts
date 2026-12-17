import type { ChordKey } from "../chord-beats";

/** Krumhansl–Kessler profiles, for a key from written notes alone. */
const MAJOR = [
  6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88,
];
const MINOR = [
  6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17,
];
const KEY_NAMES = [
  "C",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
];
const MINOR_NAMES = [
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "Bb",
  "B",
];

/** The key of written notes: how long each pitch class lasts, and the note the tune ends on. */
export function keyOfNotes(
  notes: readonly { midi: number; length: number }[],
): ChordKey | null {
  if (notes.length < 4) return null;
  const total = new Array<number>(12).fill(0);
  for (const n of notes) total[n.midi % 12]! += Math.min(48, n.length);
  const last = notes.at(-1)!.midi % 12;
  const sum = total.reduce((a, b) => a + b, 0);
  const mean = sum / 12;
  const spread = Math.hypot(...total.map((v) => v - mean)) || 1;
  const list: { tonic: number; mode: "major" | "minor"; r: number }[] = [];
  for (let tonic = 0; tonic < 12; tonic++)
    for (const mode of ["major", "minor"] as const) {
      const profile = mode === "major" ? MAJOR : MINOR;
      const pm = profile.reduce((a, b) => a + b, 0) / 12;
      const ps = Math.hypot(...profile.map((v) => v - pm));
      let dot = 0;
      for (let i = 0; i < 12; i++)
        dot += (total[i]! - mean) * (profile[(i - tonic + 12) % 12]! - pm);
      list.push({
        tonic,
        mode,
        r: dot / (spread * ps) + (last === tonic ? 0.12 : 0),
      });
    }
  list.sort((a, b) => b.r - a.r);
  const best = list[0]!;
  return {
    tonic: best.tonic,
    mode: best.mode,
    name: `${(best.mode === "major" ? KEY_NAMES : MINOR_NAMES)[best.tonic]!} ${best.mode}`,
    confidence: Math.max(0, Math.min(1, (best.r - list[1]!.r) * 5)),
  };
}
