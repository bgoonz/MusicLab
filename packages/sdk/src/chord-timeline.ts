import { Note } from "tonal";
import type { TranscribedNote } from "@practice-lab/protocol";

/** A practice chart of major and minor triads. Weight each pitch class by how long it
 * rings in the window so a staggered strum counts together and a passing note counts less.
 * Leave rests, melodies and ambiguous mixtures blank.
 */
export function chordTimeline(notes: readonly TranscribedNote[]) {
  const step = 0.2;
  const windows = new Map<number, { weights: Float32Array; bass: number; pitches: Set<number> }>();
  for (const { midi, time, duration, velocity } of notes) {
    if (duration < 0.09 || velocity < 0.12) continue;
    const end = time + duration;
    for (let i = Math.floor(time / step); i < Math.ceil(end / step); i++) {
      const overlap = Math.min(end, (i + 1) * step) - Math.max(time, i * step);
      const frame = windows.get(i) ?? { weights: new Float32Array(12), bass: Infinity, pitches: new Set<number>() };
      const weights = frame.weights;
      const pc = midi % 12;
      weights[pc] = Math.max(weights[pc]!, velocity * overlap / step);
      if (velocity * overlap / step >= 0.10) {
        frame.bass = Math.min(frame.bass, midi);
        frame.pitches.add(midi);
      }
      windows.set(i, frame);
    }
  }
  const chart: { time: number; end: number; text: string }[] = [];
  for (const [i, { weights, bass, pitches }] of [...windows].sort(([a], [b]) => a - b)) {
    const total = weights.reduce((a, b) => a + b, 0);
    let best = 0, second = 0, label = "";
    for (let root = 0; root < 12; root++) {
      for (const third of [3, 4]) {
        const tones = [weights[root]!, weights[(root + third) % 12]!, weights[(root + 7) % 12]!];
        if (Math.min(...tones) < Math.max(0.1, 0.18 * Math.max(...tones))) continue;
        const score = tones.reduce((a, b) => a + b, 0);
        if (score > best) {
          second = best;
          best = score;
          label = Note.pitchClass(Note.fromMidi(60 + root)) + (third === 3 ? "m" : "");
        } else second = Math.max(second, score);
      }
    }
    // Basic Pitch sometimes loses a quiet fifth under a doubled root. A strong third,
    // a root in the bass and independent octave support can still identify a simple triad.
    if (!label && Number.isFinite(bass) && (pitches.has(bass + 12) || pitches.has(bass + 24))) {
      const root = bass % 12;
      for (const third of [3, 4]) {
        const quality = weights[(root + third) % 12]!;
        const support = weights[root]! + quality;
        if (quality >= 0.25 && weights[root]! >= 0.25 && support >= 0.90 * total) {
          label = Note.pitchClass(Note.fromMidi(60 + root)) + (third === 3 ? "m" : "");
          best = support;
        }
      }
    }
    if (!label || best < 0.7 * total || best - second < 0.06 * total) continue;
    const time = i / 5, end = (i + 1) / 5;
    const last = chart.at(-1);
    if (last?.text === label && last.end === time) last.end = end;
    else chart.push({ time, end, text: label });
  }
  return chart.filter(({ time, end }) => end - time > 0.3);
}
