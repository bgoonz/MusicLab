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
 * After the string, letters mark how a note is played (as in lab.excerpt's `frets`):
 *
 *   "7@3b"     bent up a whole step ("7@3b1" a half step, "b3" three semitones, "b0.5" a quarter tone)
 *   "5@3h"     hammer-on to the next note on string 3; "7@3p" a pull-off
 *   "5@3s"     slide to the next note on string 3
 *   "7@2v"     vibrato; "5@4m" palm muted; "12@3n" a natural harmonic
 *   "x@4"      a dead (muted) note on string 4 ("5@4x" is the same, fretted at 5)
 *
 * Pitches are in sounding pitch, as <lab-fretboard> takes them (guitar's open low E is E2); with
 * `written`, they are as guitar music is written, an octave higher (as <lab-staff tab> takes them).
 * Frets count from the capo, as tab is written.
 */
import { Note } from "tonal";
import { formatLength, parseLength, TAB_TUNINGS } from "../../../score/notation";

/** Highest fret a pitch is placed on. */
export const MAX_FRET = 24;

export interface TabPosition {
  /** 1 is the highest string. */
  string: number;
  /** Counted from the capo. */
  fret: number;
  /** Sounding pitch. */
  midi: number;
  /** Bent up by this many semitones (2 is a whole step). */
  bend?: number;
  /** Hammer-on, pull-off or slide from this note to the next one on the same string. */
  hammer?: true;
  pull?: true;
  slide?: true;
  vibrato?: true;
  /** A dead note: drawn "x". */
  mute?: true;
  palmMute?: true;
  harmonic?: true;
}

type Techniques = Pick<
  TabPosition,
  | "bend"
  | "hammer"
  | "pull"
  | "slide"
  | "vibrato"
  | "mute"
  | "palmMute"
  | "harmonic"
>;
const LETTERS: Record<string, keyof Techniques> = {
  h: "hammer",
  p: "pull",
  s: "slide",
  v: "vibrato",
  x: "mute",
  m: "palmMute",
  n: "harmonic",
};

/** The technique letters after a string number, e.g. "b", "b1", "h", "bs". Null if they can't be read. */
function techniques(text: string): Techniques | null {
  const result: Techniques = {};
  const pattern = /b(\d+(?:\.\d+)?)?|[hpsvxmn]/gy;
  let match: RegExpExecArray | null;
  let read = 0;
  while ((match = pattern.exec(text))) {
    read = pattern.lastIndex;
    if (match[0][0] === "b") {
      const bend = match[1] === undefined ? 2 : Number(match[1]);
      if (!(bend >= 0.25 && bend <= 5) || result.bend !== undefined)
        return null;
      result.bend = bend;
    } else (result as Record<string, unknown>)[LETTERS[match[0]]!] = true;
  }
  return read === text.length ? result : null;
}

export type TabToken =
  | { kind: "note"; positions: TabPosition[]; beats: number }
  /** `held`: the note before goes on (tied), so nothing new is played but it isn't silent. */
  | { kind: "rest"; beats: number; held?: true }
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
  const names =
    typeof tuning === "string"
      ? tuning in TAB_TUNINGS
        ? TAB_TUNINGS[tuning as keyof typeof TAB_TUNINGS]
        : tuning.split(/\s+/).filter(Boolean)
      : tuning?.length
        ? tuning
        : TAB_TUNINGS.guitar;
  return names.map((name) => {
    const midi = Note.midi(name);
    if (midi === null)
      throw new RangeError(`Unknown note "${name}" in the tuning`);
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
function place(
  midis: number[],
  taken: Set<number>,
  tuning: readonly number[],
  capo: number,
): (TabPosition | null)[] {
  const order = midis
    .map((midi, i) => ({ midi, i }))
    .sort((a, b) => b.midi - a.midi);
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

/** Read <lab-tab> text; a word that can't be played on these strings is skipped (a chord keeps the notes that fit). */
export function parseTab(
  text: string | null | undefined,
  options: TabOptions = {},
): TabToken[] {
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
    if (body === "-") {
      tokens.push({ kind: "rest", beats, held: true });
      continue;
    }
    const parts = body.split("+");
    const positions: (TabPosition | null)[] = [];
    const taken = new Set<number>();
    const loose: { index: number; midi: number }[] = [];
    let ok = parts.length > 0;
    for (const part of parts) {
      const [what = "", on] = part.split("@");
      const onMatch = on === undefined ? null : /^(\d+)(.*)$/.exec(on);
      if (on !== undefined && !onMatch) {
        ok = false;
        break;
      }
      const string = onMatch ? Number(onMatch[1]) : null;
      const how = techniques(onMatch?.[2] ?? "");
      if (
        !how ||
        (string !== null &&
          !(Number.isInteger(string) && string >= 1 && string <= tuning.length))
      ) {
        ok = false;
        break;
      }
      if (what === "x" && string !== null) {
        // A dead note with no fret: drawn "x" on its string.
        positions.push({
          string,
          fret: 0,
          midi: openPitch(tuning, string, capo)!,
          ...how,
          mute: true,
        });
        taken.add(string);
        continue;
      }
      if (/^\d+$/.test(what)) {
        // A fret number needs its string.
        const fret = Number(what);
        if (string === null || fret > MAX_FRET) {
          ok = false;
          break;
        }
        positions.push({
          string,
          fret,
          midi: openPitch(tuning, string, capo)! + fret,
          ...how,
        });
        taken.add(string);
        continue;
      }
      const note = Note.get(what);
      if (note.empty || note.oct === undefined) {
        ok = false;
        break;
      }
      const midi = note.midi! + shift;
      if (string === null) {
        loose.push({ index: positions.length, midi });
        positions.push(null);
        continue;
      }
      const fret = midi - openPitch(tuning, string, capo)!;
      if (fret < 0 || fret > MAX_FRET) {
        ok = false;
        break;
      }
      positions.push({ string, fret, midi, ...how });
      taken.add(string);
    }
    if (!ok) continue;
    const placed = place(
      loose.map((l) => l.midi),
      taken,
      tuning,
      capo,
    );
    loose.forEach((l, i) => {
      positions[l.index] = placed[i] ?? null;
    });
    // A chord with more notes than fit keeps the ones that do.
    const sorted = positions
      .filter((p) => p !== null)
      .sort((a, b) => a.string - b.string);
    if (!sorted.length) continue;
    if (new Set(sorted.map((p) => p.string)).size !== sorted.length) continue; // two notes on one string
    tokens.push({ kind: "note", positions: sorted, beats });
  }
  return tokens;
}

/** One position as text: "3@6", "7@3b", "5@3h". */
export function positionText(p: TabPosition) {
  const bend = p.bend === undefined ? "" : p.bend === 2 ? "b" : `b${p.bend}`;
  const letters = (Object.keys(LETTERS) as (keyof typeof LETTERS)[])
    .filter((k) => p[LETTERS[k]!])
    .join("");
  return `${p.fret}@${p.string}${bend}${letters}`;
}

/** Back to text, every note as fret@string: "3@6 0@5+2@4:2 | z". */
export function formatTab(tokens: readonly TabToken[]) {
  return tokens
    .map((token) => {
      if (token.kind === "bar") return "|";
      const length = token.beats === 1 ? "" : `:${formatLength(token.beats)}`;
      return (
        (token.kind === "rest"
          ? token.held
            ? "-"
            : "z"
          : token.positions.map(positionText).join("+")) + length
      );
    })
    .join(" ");
}

/** A note as `<lab-tab>.notes` gives it, or one written by hand: no positions (or `rest`) is a rest. */
export interface TabNote {
  positions: readonly Omit<TabPosition, "midi">[];
  beats: number;
  /** With no positions: the note before goes on (tied), rather than a rest. */
  held?: boolean;
}

/**
 * Notes and rests back to text, with bar lines every `bar` beats: a note belongs to the bar it starts in and
 * may ring over the bar line. A full last bar ends with "|", so the next note starts a new one.
 */
export function writeTab(notes: readonly TabNote[], bar = 4) {
  const tokens: TabToken[] = [];
  let beat = 0;
  let current = 0;
  const reach = () => {
    const at = Math.floor(beat / bar + 1e-6);
    if (at > current) tokens.push({ kind: "bar" });
    current = at;
  };
  let sounding = false; // a note is there to go on
  for (const { positions, beats, held } of notes) {
    reach();
    sounding = positions.length > 0 || (sounding && Boolean(held));
    tokens.push(
      positions.length
        ? {
            kind: "note",
            positions: [...positions]
              .sort((a, b) => a.string - b.string)
              .map((p) => ({ midi: 0, ...p })),
            beats,
          }
        : sounding
          ? { kind: "rest", beats, held: true }
          : { kind: "rest", beats },
    );
    beat += beats;
  }
  reach();
  return formatTab(tokens);
}

/** How a length is written: its note value in beats (4, 2, 1, 0.5, 0.25, 0.125), dotted or in a triplet. */
export function noteValue(beats: number) {
  let best = { value: 1, dotted: false, triplet: false, off: Infinity };
  for (const value of [4, 2, 1, 0.5, 0.25, 0.125])
    for (const [times, dotted, triplet] of [
      [1, false, false],
      [1.5, true, false],
      [2 / 3, false, true],
    ] as const) {
      const off = Math.abs(beats - value * times);
      if (off < best.off - 1e-6) best = { value, dotted, triplet, off };
    }
  const { value, dotted, triplet } = best;
  return { value, dotted, triplet };
}

const VALUE_NAMES: Record<number, string> = {
  4: "whole",
  2: "half",
  1: "quarter",
  0.5: "eighth",
  0.25: "sixteenth",
  0.125: "thirty-second",
};
/** "dotted quarter", "eighth triplet". */
export function speakLength(beats: number) {
  const { value, dotted, triplet } = noteValue(beats);
  return `${dotted ? "dotted " : ""}${VALUE_NAMES[value]}${triplet ? " triplet" : ""}`;
}

/**
 * The next note on the same string after token `index`, for a hammer-on, pull-off or slide to land
 * on (bar lines and a tie are passed over; a rest ends the phrase). Null when there is none.
 */
export function nextOnString(
  tokens: readonly TabToken[],
  index: number,
  string: number,
): { index: number; position: TabPosition } | null {
  for (let i = index + 1; i < tokens.length; i++) {
    const token = tokens[i]!;
    if (token.kind === "bar") continue;
    if (token.kind === "rest") {
      if (token.held) continue;
      return null;
    }
    const position = token.positions.find((p) => p.string === string);
    return position ? { index: i, position } : null;
  }
  return null;
}

/** "a whole step", "a half step", "3 semitones". */
export function bendName(semitones: number) {
  if (semitones === 2) return "a whole step";
  if (semitones === 1) return "a half step";
  if (semitones === 0.5) return "a quarter step";
  if (semitones === 3) return "a step and a half";
  return `${semitones} semitones`;
}

/** The bend's label over the tab, as guitarists write it: "full", "½", "1½", "¼". */
export function bendLabel(semitones: number) {
  const steps = semitones / 2;
  if (steps === 1) return "full";
  const whole = Math.floor(steps);
  const rest = steps - whole;
  const fraction =
    rest === 0.5
      ? "½"
      : rest === 0.25
        ? "¼"
        : rest === 0.75
          ? "¾"
          : rest
            ? String(Math.round(rest * 100) / 100).replace(/^0/, "")
            : "";
  return `${whole || !fraction ? whole : ""}${fraction}`;
}

/**
 * "string 6 fret 3" or "string 3 open": how a screen reader should say one position, with its
 * technique ("string 2 fret 7, bent up a whole step", "string 3 fret 5, hammer-on to fret 7").
 * `next` is where a hammer-on, pull-off or slide lands (see nextOnString).
 */
export function speakPosition(
  position: TabPosition,
  next?: TabPosition | null,
) {
  const fret = (f: number) => (f === 0 ? "open" : `fret ${f}`);
  const words = [
    `string ${position.string} ${position.mute ? "dead note" : position.harmonic ? `harmonic at fret ${position.fret}` : fret(position.fret)}`,
  ];
  if (position.palmMute) words.push("palm muted");
  if (position.bend !== undefined)
    words.push(`bent up ${bendName(position.bend)}`);
  if (position.vibrato) words.push("vibrato");
  const to = next
    ? ` to ${next.fret === 0 ? "the open string" : `fret ${next.fret}`}`
    : "";
  if (position.hammer) words.push(`hammer-on${to}`);
  if (position.pull) words.push(`pull-off${to}`);
  if (position.slide)
    words.push(
      next
        ? `slide ${next.fret >= position.fret ? "up" : "down"}${to}`
        : "slide",
    );
  return words.join(", ");
}
