import { Chord, Note } from "tonal";

/** The bass register: E1 (a bass's open E) to G3. */
const LOW = 28;
const HIGH = 55;

function rootOf(symbol: string): number | null {
  const [main, slash] = symbol.split("/");
  const chord = Chord.get(main!);
  const name = slash ?? chord.tonic;
  if (chord.empty || !name) return null;
  const chroma = Note.chroma(name);
  return chroma === undefined || Number.isNaN(chroma) ? null : chroma;
}

/** The octave of `chroma` nearest `near`, kept in the bass register. */
function nearest(chroma: number, near: number) {
  let best = LOW + ((chroma - LOW) % 12 + 12) % 12;
  for (let midi = best; midi <= HIGH; midi += 12) if (Math.abs(midi - near) < Math.abs(best - near)) best = midi;
  return best;
}

/**
 * A walking bass line for one chord: MIDI notes, one per beat. Root on the downbeat, chord tones in
 * between, and a chromatic approach (from a half step below, or above on alternate bars) into the next
 * chord's root on the last beat. `previous` is the last note played, so the line moves by small steps;
 * `bar` alternates the shape so it doesn't repeat exactly.
 */
export function walkingBass(symbol: string, next: string, options: { beats?: number; previous?: number; bar?: number } = {}): number[] {
  const beats = Math.max(1, Math.floor(options.beats ?? 4));
  const rootChroma = rootOf(symbol);
  if (rootChroma === null) return [];
  const root = nearest(rootChroma, options.previous ?? 40);
  const chord = Chord.get(symbol.split("/")[0]!);
  const tones = chord.intervals.map((interval) => Note.transpose("C", interval)).map((n) => (Note.chroma(n)! + 12) % 12);
  const third = tones.find((t) => t === 3 || t === 4) ?? 4;
  const fifth = tones.find((t) => t === 6 || t === 7 || t === 8) ?? 7;
  const seventh = tones.find((t) => t === 9 || t === 10 || t === 11);
  const nextChroma = rootOf(next) ?? rootChroma;
  const even = (options.bar ?? 0) % 2 === 0;

  if (beats === 1) return [root];
  const line = [root];
  // Middle beats climb through chord tones (descending on alternate bars when there's room).
  const middle = beats === 2 ? [] : beats === 3 ? [root + fifth] : [root + third, root + fifth, root + (seventh ?? 12)].slice(0, beats - 2);
  const shaped = even || root + 12 > HIGH ? middle : middle.map((m) => m - 12 >= LOW ? m - 12 : m).reverse();
  line.push(...shaped.map((m) => (m > HIGH ? m - 12 : m)));
  const target = nearest(nextChroma, line.at(-1)!);
  const approach = even ? target - 1 : target + 1;
  line.push(approach < LOW ? approach + 12 : approach > HIGH ? approach - 12 : approach);
  return line;
}
