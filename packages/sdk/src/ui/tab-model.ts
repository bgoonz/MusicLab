/**
 * The music behind <lab-tab>, with no DOM: reading its text into string and fret positions.
 *
 * Strings are numbered as guitarists number them: 1 is the highest, 6 the low E on a guitar. Each
 * word is a note, a chord, a rest or a bar line, with an optional length after a colon (in beats):
 *
 *   "3@6"      fret 3 on string 6
 *   "G3"       G3, on the highest string that can play it (open position)
 *   "G3@4"     G3 on string 4 (fret 5)
 *   "3@5+2@4+0@3:2"   a chord, two beats long
 *   "z" a rest, "|" a bar line
 *
 * Pitches are in sounding pitch, as <lab-fretboard> takes them (guitar's open low E is E2); with
 * `written`, they are as guitar music is written, an octave higher (as <lab-staff tab> takes them).
 * Frets count from the capo, as tab is written.
 */
import { Note } from "tonal";
import { formatLength, parseLength, TAB_TUNINGS } from "../notation";

/** Highest fret a pitch is placed on. */
export const MAX_FRET = 24;

export interface TabPosition {
  /** 1 is the highest string. */
  string: number;
  /** Counted from the capo. */
  fret: number;
  /** Sounding pitch. */
  midi: number;
}

export type TabToken =
  | { kind: "note"; positions: TabPosition[]; beats: number }
  | { kind: "rest"; beats: number }
  | { kind: "bar" };

export interface TabOptions {
  /** Open strings in sounding pitch, lowest first ("E2 A2 D3 G3 B3 E4"), or "guitar" / "bass". */
  tuning?: string | readonly string[] | null;
  capo?: number;
  /** Pitches are written an octave above where they sound. */
  written?: boolean;
}

/** Open strings as MIDI numbers, lowest first. */
export function tabTuning(tuning: TabOptions["tuning"]): number[] {
  const names = typeof tuning === "string"
    ? (tuning in TAB_TUNINGS ? TAB_TUNINGS[tuning as keyof typeof TAB_TUNINGS] : tuning.split(/\s+/).filter(Boolean))
    : tuning?.length ? tuning : TAB_TUNINGS.guitar;
  return names.map((name) => {
    const midi = Note.midi(name);
    if (midi === null) throw new RangeError(`Unknown note "${name}" in the tuning`);
    return midi;
  });
}

/** The open (capo) pitch of a string numbered from the top: string 1 is the last in the tuning. */
function openPitch(tuning: readonly number[], string: number, capo: number) {
  const open = tuning[tuning.length - string];
  return open === undefined ? null : open + capo;
}

/**
 * Where pitches go when no string is given: each on the highest string that can play it and
 * that the chord isn't already using, highest pitch first.
 */
function place(midis: number[], taken: Set<number>, tuning: readonly number[], capo: number): (TabPosition | null)[] {
  const order = midis.map((midi, i) => ({ midi, i })).sort((a, b) => b.midi - a.midi);
  const placed: (TabPosition | null)[] = midis.map(() => null);
  for (const { midi, i } of order) {
    for (let string = 1; string <= tuning.length; string++) {
      if (taken.has(string)) continue;
      const fret = midi - openPitch(tuning, string, capo)!;
      if (fret >= 0 && fret <= MAX_FRET) {
        taken.add(string);
        placed[i] = { string, fret, midi };
        break;
      }
    }
  }
  return placed;
}

/** Read <lab-tab> text; a word that can't be played on these strings is skipped. */
export function parseTab(text: string | null | undefined, options: TabOptions = {}): TabToken[] {
  const tuning = tabTuning(options.tuning);
  const capo = options.capo ?? 0;
  const shift = options.written ? -12 : 0;
  const tokens: TabToken[] = [];
  for (const word of (text ?? "").split(/\s+/).filter(Boolean)) {
    if (word === "|") {
      tokens.push({ kind: "bar" });
      continue;
    }
    const colon = word.indexOf(":");
    const body = colon < 0 ? word : word.slice(0, colon);
    const beats = colon < 0 ? 1 : parseLength(word.slice(colon + 1));
    if (beats === null) continue;
    if (body === "z") {
      tokens.push({ kind: "rest", beats });
      continue;
    }
    const parts = body.split("+");
    const positions: (TabPosition | null)[] = [];
    const taken = new Set<number>();
    const loose: { index: number; midi: number }[] = [];
    let ok = parts.length > 0;
    for (const part of parts) {
      const [what = "", on] = part.split("@");
      const string = on === undefined ? null : Number(on);
      if (string !== null && !(Number.isInteger(string) && string >= 1 && string <= tuning.length)) { ok = false; break; }
      if (/^\d+$/.test(what)) {
        // A fret number needs its string.
        const fret = Number(what);
        if (string === null || fret > MAX_FRET) { ok = false; break; }
        positions.push({ string, fret, midi: openPitch(tuning, string, capo)! + fret });
        taken.add(string);
        continue;
      }
      const note = Note.get(what);
      if (note.empty || note.oct === undefined) { ok = false; break; }
      const midi = note.midi! + shift;
      if (string === null) {
        loose.push({ index: positions.length, midi });
        positions.push(null);
        continue;
      }
      const fret = midi - openPitch(tuning, string, capo)!;
      if (fret < 0 || fret > MAX_FRET) { ok = false; break; }
      positions.push({ string, fret, midi });
      taken.add(string);
    }
    if (!ok) continue;
    const placed = place(loose.map((l) => l.midi), taken, tuning, capo);
    loose.forEach((l, i) => { positions[l.index] = placed[i] ?? null; });
    if (positions.some((p) => p === null)) continue;
    const sorted = (positions as TabPosition[]).sort((a, b) => a.string - b.string);
    if (new Set(sorted.map((p) => p.string)).size !== sorted.length) continue; // two notes on one string
    tokens.push({ kind: "note", positions: sorted, beats });
  }
  return tokens;
}

/** Back to text, every note as fret@string: "3@6 0@5+2@4:2 | z". */
export function formatTab(tokens: readonly TabToken[]) {
  return tokens
    .map((token) => {
      if (token.kind === "bar") return "|";
      const length = token.beats === 1 ? "" : `:${formatLength(token.beats)}`;
      return (token.kind === "rest" ? "z" : token.positions.map((p) => `${p.fret}@${p.string}`).join("+")) + length;
    })
    .join(" ");
}

/** "string 6 fret 3" or "string 3 open": how a screen reader should say one position. */
export function speakPosition(position: TabPosition) {
  return `string ${position.string} ${position.fret === 0 ? "open" : `fret ${position.fret}`}`;
}
