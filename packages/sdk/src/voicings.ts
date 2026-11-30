/**
 * Chord voicings for keyboard-style instruments: which octave each chord tone goes in. A voicing
 * is a list of note names (spelled as in the chord symbol) from low to high. `voiceLead` picks,
 * for each chord in a progression, the voicing that moves least from the one before, which is
 * how pianists and arrangers connect changes. No audio here, so it is unit-tested on its own.
 */
import * as Tonal from "tonal";

export type VoicingStyle = "close" | "drop2" | "shell" | "spread";

export interface VoicingOptions {
  /** "close" (all within an octave, the default), "drop2" (second voice from the top dropped an octave), "shell" (root, 3rd, 7th) or "spread" (root low, the rest an octave up). */
  style?: VoicingStyle;
  /** Which chord tone is lowest: 0 root position, 1 first inversion, … (close and drop2). */
  inversion?: number;
  /** Octave of the lowest chord tone (default 4, or 3 for shell and spread). */
  octave?: number;
}

export interface VoiceLeadOptions {
  style?: VoicingStyle;
  /** Where the first chord sits: the voicing whose middle is nearest this note (default "C4"). */
  start?: string;
  /** Lowest and highest notes allowed (default "C3" to "C6"). */
  low?: string;
  high?: string;
}

interface Parsed {
  /** Chord tones without the slash bass, in chord order, with their intervals from the root. */
  tones: { pc: string; interval: string }[];
  bass: string | null;
}

function parse(symbol: string): Parsed {
  const [main = "", slash] = symbol.split("/");
  const chord = Tonal.Chord.get(main);
  if (chord.empty) throw new RangeError(`Unknown chord "${symbol}"`);
  let bass: string | null = null;
  if (slash) {
    const note = Tonal.Note.get(slash);
    if (note.empty) throw new RangeError(`Unknown bass note in "${symbol}"`);
    bass = note.pc;
  }
  return { tones: chord.notes.map((pc, i) => ({ pc, interval: chord.intervals[i] ?? "" })), bass };
}

const chroma = (pc: string) => Tonal.Note.chroma(pc) ?? 0;

/** Spell a MIDI number with a given pitch-class name ("B#" at 60 → "B#3"). */
function spell(pc: string, midi: number): string {
  for (const octave of [Math.floor(midi / 12) - 1, Math.floor(midi / 12) - 2, Math.floor(midi / 12)]) {
    if (Tonal.Note.midi(`${pc}${octave}`) === midi) return `${pc}${octave}`;
  }
  return Tonal.Note.fromMidi(midi);
}

/** The lowest MIDI number of this pitch class at or above `floor`. */
const atOrAbove = (pc: string, floor: number) => floor + ((chroma(pc) - floor % 12 + 120) % 12);

/** Stack pitch classes upward from `floor`, each strictly above the last. */
function stack(pcs: string[], floor: number): { pc: string; midi: number }[] {
  const out: { pc: string; midi: number }[] = [];
  let previous = floor - 1;
  for (const pc of pcs) {
    const midi = atOrAbove(pc, previous + 1);
    out.push({ pc, midi });
    previous = midi;
  }
  return out;
}

const rotate = <T>(list: T[], by: number) => list.map((_, i) => list[(i + by) % list.length]!);

/** The tones a style uses, before inversion: a shell keeps the root, the 3rd (or 4th) and the 7th (or 6th). */
function styleTones(parsed: Parsed, style: VoicingStyle): string[] {
  const pcs = parsed.tones.map((t) => t.pc);
  if (style !== "shell") return pcs;
  const find = (...intervals: string[]) => parsed.tones.find((t) => intervals.includes(t.interval))?.pc;
  const root = parsed.tones[0]!.pc;
  const fifth = find("5P", "5d", "5A");
  const third = find("3M", "3m", "4P", "2M") ?? fifth;
  const seventh = find("7m", "7M", "7d", "6M") ?? fifth;
  return [...new Set([root, third, seventh].filter((pc): pc is string => Boolean(pc)))];
}

function build(parsed: Parsed, style: VoicingStyle, inversion: number, floor: number): { pc: string; midi: number }[] {
  const pcs = styleTones(parsed, style);
  let notes: { pc: string; midi: number }[];
  if (style === "shell") {
    // The root stays at the bottom; the 3rd and 7th swap places above it.
    const [root, ...upper] = pcs;
    const first = stack([root!], floor);
    notes = [...first, ...stack(rotate(upper, inversion % Math.max(1, upper.length)), first[0]!.midi + 1)];
  } else if (style === "spread") {
    const [root, ...upper] = pcs;
    const first = stack([root!], floor);
    notes = [...first, ...stack(upper, first[0]!.midi + 12)];
  } else {
    notes = stack(rotate(pcs, inversion % pcs.length), floor);
    if (style === "drop2" && notes.length >= 4) {
      const dropped = notes.splice(notes.length - 2, 1)[0]!;
      notes.unshift({ pc: dropped.pc, midi: dropped.midi - 12 });
    }
  }
  if (parsed.bass && chroma(parsed.bass) !== chroma(notes[0]!.pc)) {
    const below = notes[0]!.midi - 1;
    notes.unshift({ pc: parsed.bass, midi: below - ((below - chroma(parsed.bass) + 120) % 12) });
  }
  return notes;
}

/** One voicing: voicing("Cmaj7", { inversion: 1 }) → ["E4","G4","B4","C5"]. */
export function voicing(symbol: string, options: VoicingOptions = {}): string[] {
  const style = options.style ?? "close";
  const parsed = parse(symbol);
  const octave = options.octave ?? (style === "shell" || style === "spread" ? 3 : 4);
  const notes = build(parsed, style, Math.max(0, Math.floor(options.inversion ?? 0)), (octave + 1) * 12);
  return notes.map((n) => spell(n.pc, n.midi));
}

/** How far the voices move from one voicing to the next, in semitones. */
function movement(from: number[], to: number[]): number {
  if (from.length === to.length) return from.reduce((sum, midi, i) => sum + Math.abs(midi - to[i]!), 0);
  // Different sizes: each new voice from its nearest old one.
  return to.reduce((sum, midi) => sum + Math.min(...from.map((m) => Math.abs(m - midi))), 0);
}

/**
 * Voicings for a progression with smooth voice leading: voiceLead(["Dm7","G7","Cmaj7"]) gives
 * each chord the voicing (any inversion, in range) that moves least from the one before.
 */
export function voiceLead(symbols: string[], options: VoiceLeadOptions = {}): string[][] {
  const style = options.style ?? "close";
  const low = Tonal.Note.midi(options.low ?? "C3") ?? 48;
  const high = Tonal.Note.midi(options.high ?? "C6") ?? 84;
  const start = Tonal.Note.midi(options.start ?? "C4") ?? 60;
  let previous: number[] | null = null;
  return symbols.map((symbol) => {
    const parsed = parse(symbol);
    const size = styleTones(parsed, style).length;
    const candidates: { pc: string; midi: number }[][] = [];
    for (let floor = low; floor <= high; floor += 1) {
      for (let inversion = 0; inversion < size; inversion++) {
        const notes = build(parsed, style, inversion, floor);
        // Each candidate once: built from where its lowest chord tone actually is.
        if (notes.some((n) => n.midi < low || n.midi > high)) continue;
        const key = notes.map((n) => n.midi).join(",");
        if (!candidates.some((c) => c.map((n) => n.midi).join(",") === key)) candidates.push(notes);
      }
    }
    if (!candidates.length) throw new RangeError(`"${symbol}" doesn't fit between ${options.low ?? "C3"} and ${options.high ?? "C6"}`);
    const middle = (notes: { midi: number }[]) => notes.reduce((sum, n) => sum + n.midi, 0) / notes.length;
    const cost = (notes: { midi: number }[]) => {
      const midis = notes.map((n) => n.midi);
      // Mostly smoothness; a little pull back to the starting register so a long progression doesn't drift.
      return previous ? movement(previous, midis) + Math.abs(middle(notes) - start) * 0.15 : Math.abs(middle(notes) - start);
    };
    let best = candidates[0]!;
    for (const candidate of candidates) if (cost(candidate) < cost(best)) best = candidate;
    previous = best.map((n) => n.midi);
    return best.map((n) => spell(n.pc, n.midi));
  });
}
