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

// ---------- Guitar shapes ----------

export interface GuitarShape {
  /** One entry per string, lowest string first: the fret, 0 for open, null for a muted string. */
  frets: (number | null)[];
  /** Sounding notes, lowest first. */
  notes: string[];
  /** The hand's position: the lowest fret pressed, or 0 for an open-position shape. */
  position: number;
  /** The fret a finger lays across several strings, if any. */
  barre: number | null;
}

export interface GuitarShapeOptions {
  /** Open strings, lowest first (default standard tuning "E2 A2 D3 G3 B3 E4"). */
  tuning?: string[] | string;
  /** Highest fret to use (default 12). */
  maxFret?: number;
  /** Frets one hand covers (default 4). */
  span?: number;
  /** Allow a chord tone other than the root in the bass (default false). */
  inversions?: boolean;
}

const STANDARD = ["E2", "A2", "D3", "G3", "B3", "E4"];

function tuningMidis(tuning: GuitarShapeOptions["tuning"]): number[] {
  const list = typeof tuning === "string" ? tuning.split(/\s+/).filter(Boolean) : tuning ?? STANDARD;
  const midis = list.map((note) => Tonal.Note.midi(note));
  if (midis.length < 3 || midis.length > 8 || midis.some((m) => m === null)) throw new RangeError("guitarShapes: tuning is 3–8 notes, lowest string first");
  return midis as number[];
}

/**
 * Playable guitar shapes for a chord, lowest position first: guitarShapes("C") includes the open
 * shape [null, 3, 2, 0, 1, 0]. Every shape has the root in the bass (unless `inversions`), the
 * chord's 3rd and 7th, no more than four fingers (a barre counts as one) and at least three strings.
 */
export function guitarShapes(symbol: string, options: GuitarShapeOptions = {}): GuitarShape[] {
  const parsed = parse(symbol);
  const tuning = tuningMidis(options.tuning);
  const maxFret = Math.max(3, Math.min(24, Math.floor(options.maxFret ?? 12)));
  const span = Math.max(2, Math.min(6, Math.floor(options.span ?? 4)));
  const chromas = new Map(parsed.tones.map((t) => [chroma(t.pc), t]));
  if (parsed.bass) chromas.set(chroma(parsed.bass), { pc: parsed.bass, interval: "bass" });
  const essential = new Set(styleTones(parsed, "shell").map(chroma));
  const bassChroma = chroma(parsed.bass ?? parsed.tones[0]!.pc);
  const found = new Map<string, { shape: GuitarShape; cost: number }>();

  for (let low = 1; low <= maxFret - span + 1; low++) {
    // Each string: muted, open, or a fret in this hand position that plays a chord tone.
    const choices = tuning.map((open) => {
      const options: (number | null)[] = [null];
      if (chromas.has(open % 12)) options.push(0);
      for (let fret = low; fret < low + span; fret++) if (chromas.has((open + fret) % 12)) options.push(fret);
      return options;
    });
    const frets: (number | null)[] = new Array(tuning.length).fill(null);
    const walk = (string: number) => {
      if (string < tuning.length) {
        for (const choice of choices[string]!) {
          frets[string] = choice;
          walk(string + 1);
        }
        return;
      }
      const sounding = frets.flatMap((fret, s) => (fret === null ? [] : [tuning[s]! + fret]));
      if (sounding.length < 3) return;
      // Sounding strings in one block, except a single muted string inside it (as in many jazz shapes).
      const first = frets.findIndex((f) => f !== null), last = frets.length - 1 - [...frets].reverse().findIndex((f) => f !== null);
      const gaps = frets.slice(first, last + 1).filter((f) => f === null).length;
      if (gaps > 1) return;
      const bass = Math.min(...sounding);
      if (!options.inversions && bass % 12 !== bassChroma) return;
      const present = new Set(sounding.map((m) => m % 12));
      for (const tone of essential) if (!present.has(tone)) return;
      const pressed = frets.filter((f): f is number => f !== null && f > 0);
      if (pressed.length && Math.max(...pressed) - Math.min(...pressed) >= span) return;
      const lowest = pressed.length ? Math.min(...pressed) : 0;
      const atLowest = pressed.filter((f) => f === lowest).length;
      const barre = atLowest >= 2 && lowest > 0 ? lowest : null;
      const fingers = pressed.length - (barre ? atLowest - 1 : 0);
      if (fingers > 4) return;
      // A barre must cover every string from where it starts, so nothing above it can be open.
      if (barre) {
        const from = frets.findIndex((f) => f === barre);
        if (frets.slice(from).some((f) => f === 0)) return;
      }
      // Open position: open strings ringing with the hand at the nut.
      const open = frets.includes(0) && (!pressed.length || Math.max(...pressed) <= span);
      const position = open ? 0 : lowest;
      const key = frets.map((f) => (f === null ? "x" : f)).join(",");
      if (found.has(key)) return;
      // Prefer full, low and easy shapes: more strings, open strings, fewer fingers and gaps.
      const cost = -sounding.length * 2 - (open ? 1 : 0) + fingers + gaps * 2 + lowest * 0.1;
      found.set(key, {
        shape: { frets: [...frets], notes: frets.flatMap((fret, s) => (fret === null ? [] : [tuning[s]! + fret])).sort((a, b) => a - b).map((midi) => spell(chromas.get(midi % 12)!.pc, midi)), position, barre },
        cost,
      });
    };
    walk(0);
  }
  // The best few at each position, lowest position first.
  const byPosition = new Map<number, { shape: GuitarShape; cost: number }[]>();
  for (const entry of found.values()) byPosition.set(entry.shape.position, [...(byPosition.get(entry.shape.position) ?? []), entry]);
  return [...byPosition.keys()].sort((a, b) => a - b).flatMap((position) =>
    byPosition.get(position)!.sort((a, b) => a.cost - b.cost).slice(0, 3).map((entry) => entry.shape));
}

/**
 * Guitar shapes for a progression that keep the hand close: each chord takes the shape that moves
 * least (in position and in its notes) from the one before. `start` is the fret to begin near (default 0).
 */
export function guitarLead(symbols: string[], options: GuitarShapeOptions & { start?: number } = {}): GuitarShape[] {
  let previous: GuitarShape | null = null;
  const tuning = tuningMidis(options.tuning).length;
  return symbols.map((symbol) => {
    const shapes = guitarShapes(symbol, options);
    if (!shapes.length) throw new RangeError(`No guitar shape for "${symbol}" within fret ${options.maxFret ?? 12}`);
    const midis = (shape: GuitarShape) => shape.notes.map((note) => Tonal.Note.midi(note)!);
    // Fuller shapes sound better; a thin one has to save a lot of movement to win.
    const thin = (shape: GuitarShape) => (Math.min(tuning, 6) - shape.notes.length) * 1.5;
    const cost = (shape: GuitarShape) => thin(shape) + (previous
      ? Math.abs(shape.position - previous.position) * 1.5 + movement(midis(previous), midis(shape)) * 0.25
      : Math.abs(shape.position - (options.start ?? 0)) + shapes.indexOf(shape) * 0.01);
    let best = shapes[0]!;
    for (const shape of shapes) if (cost(shape) < cost(best)) best = shape;
    previous = best;
    return best;
  });
}
